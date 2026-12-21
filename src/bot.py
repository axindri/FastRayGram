"""One long-polling process per Telegram bot token."""

import asyncio
import logging

import httpx
from sqlalchemy import delete, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.logger import logger
from src.core.settings import settings
from src.models.notifications import Notification
from src.models.challenges import Challenge
from src.models.users import User
from src.services.db import SessionLocal, engine
from src.services.telegram import CODE_TTL, issue_challenge


class BotError(Exception):
    def __init__(self, status: int, retry_after: int = 5):
        self.status = status
        self.retry_after = retry_after


async def call(client: httpx.AsyncClient, method: str, **params):
    # Never log the request URL (contains the token) or the message body.
    try:
        response = await client.post(method, json=params, timeout=35 if method == "getUpdates" else 10)
        data = response.json()
    except (httpx.HTTPError, ValueError):
        raise BotError(503) from None
    if not data.get("ok"):
        raise BotError(data.get("error_code", response.status_code), data.get("parameters", {}).get("retry_after", 5))
    return data["result"]


async def handle_message(client: httpx.AsyncClient, message: dict) -> None:
    sender = message.get("from", {})
    chat = message.get("chat", {})
    telegram_id = sender.get("id")
    if not telegram_id or sender.get("is_bot") or chat.get("type") != "private" or chat.get("id") != telegram_id:
        return

    parts = message.get("text", "").split(maxsplit=1)
    command = parts[0].lower() if parts else ""
    if command in ("/start", f"/start@{settings.telegram.bot_username.lower()}"):
        async with SessionLocal() as db:
            code = await issue_challenge(db, telegram_id, sender.get("username"))
        text = (
            f"Код привязки Fast Ray Gram\n{code}\n\n"
            f"Действует {int(CODE_TTL.total_seconds() / 60)} минут. "
            "Вставьте его в свой профиль. Никому не передавайте код."
        )
    elif command in ("/id", f"/id@{settings.telegram.bot_username.lower()}"):
        text = f"Ваш Telegram ID: {telegram_id}"
    else:
        text = "Отправьте /start, чтобы получить код привязки, или /id, чтобы узнать Telegram ID."
    await call(client, "sendMessage", chat_id=telegram_id, text=text)


async def poll(client: httpx.AsyncClient) -> None:
    offset = 0
    while True:
        try:
            updates = await call(client, "getUpdates", offset=offset, timeout=25, allowed_updates=["message"])
            for update in updates:
                try:
                    await handle_message(client, update.get("message", {}))
                except BotError as exc:
                    if exc.status not in (400, 403):
                        raise
                    logger.warning("Telegram rejected a reply (%s)", exc.status)
                offset = update["update_id"] + 1
        except BotError as exc:
            logger.warning("Telegram polling failed (%s)", exc.status)
            await asyncio.sleep(exc.retry_after)
        except SQLAlchemyError:
            logger.error("Database unavailable during Telegram polling")
            await asyncio.sleep(5)


async def deliver_one(db: AsyncSession, client: httpx.AsyncClient) -> bool:
    result = await db.execute(
        select(Notification, User.telegram_id, User.telegram_verified_at, User.telegram_notifications_enabled)
        .join(User, User.id == Notification.user_id)
        .where(Notification.telegram_link_version.is_not(None))
        .order_by(Notification.id)
        .limit(1)
        # Serialize delivery with unlink so a completed unlink stops future sends.
        .with_for_update(skip_locked=True)
    )
    row = result.first()
    if row is None:
        return False

    notification, telegram_id, version, enabled = row
    error = None
    now = await db.scalar(select(func.clock_timestamp()))
    if not enabled:
        error = "disabled"
    elif not telegram_id or version != notification.telegram_link_version:
        error = "binding_changed"
    elif notification.subscription_expires_at and notification.subscription_expires_at <= now:
        error = "subscription_expired"
    else:
        try:
            await call(client, "sendMessage", chat_id=telegram_id, text=f"{notification.title}\n\n{notification.body}")
        except BotError as exc:
            if exc.status not in (400, 403):
                raise
            error = f"telegram_{exc.status}"
            logger.warning("Telegram rejected notification %s (%s)", notification.id, exc.status)

    processed_at = await db.scalar(select(func.clock_timestamp()))
    if error is None:
        notification.telegram_sent_at = processed_at
    else:
        notification.telegram_failed_at = processed_at
        notification.telegram_error = error
    notification.telegram_link_version = None
    await db.commit()
    return True


async def deliver_notifications(client: httpx.AsyncClient) -> None:
    next_cleanup = 0.0
    loop = asyncio.get_running_loop()
    while True:
        try:
            async with SessionLocal() as db:
                if loop.time() >= next_cleanup:
                    await db.execute(delete(Challenge).where(Challenge.expires_at <= func.now()))
                    await db.commit()
                    next_cleanup = loop.time() + 60
                delivered = await deliver_one(db, client)
            await asyncio.sleep(0.05 if delivered else 3)
        except BotError as exc:
            logger.warning("Telegram delivery failed (%s)", exc.status)
            await asyncio.sleep(exc.retry_after)
        except SQLAlchemyError:
            logger.error("Database unavailable during Telegram delivery")
            await asyncio.sleep(5)


async def main() -> None:
    if not settings.telegram.bot_url:
        raise SystemExit("Set TELEGRAM__BOT_TOKEN and TELEGRAM__BOT_USERNAME")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    base_url = f"https://api.telegram.org/bot{settings.telegram.bot_token.strip()}/"
    try:
        async with httpx.AsyncClient(base_url=base_url) as client:
            identity = await call(client, "getMe")
            if identity["username"].lower() != settings.telegram.bot_username.lower():
                raise SystemExit("TELEGRAM__BOT_USERNAME does not match the token")
            logger.info("Telegram bot started")
            async with asyncio.TaskGroup() as group:
                group.create_task(poll(client))
                group.create_task(deliver_notifications(client))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
