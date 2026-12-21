"""One long-polling process per Telegram bot token."""

import asyncio
import logging
import time
from urllib.parse import urlencode

import httpx
from asyncpg import InterfaceError, PostgresError
from sqlalchemy import delete, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from bot.config import bot_settings
from src.core.logger import logger
from src.models.challenges import Challenge
from src.models.notifications import Notification, SubscriptionReminderDelivery
from src.models.users import User
from src.services.db import SessionLocal, engine
from src.services.telegram import CODE_TTL, issue_challenge


class BotError(Exception):
    def __init__(self, status: int, retry_after: int = 5, detail: str = ""):
        self.status = status
        self.retry_after = retry_after
        super().__init__(f"{status}: {detail}" if detail else str(status))


async def call(client: httpx.AsyncClient, method: str, **params):
    try:
        response = await client.post(method, json=params, timeout=35 if method == "getUpdates" else 15)
    except httpx.HTTPError as exc:
        raise BotError(503, detail=type(exc).__name__) from None

    try:
        data = response.json()
    except ValueError:
        raise BotError(503, detail=f"Telegram returned HTTP {response.status_code} with a non-JSON response") from None

    if not isinstance(data, dict):
        raise BotError(503, detail=f"Unexpected Telegram response (HTTP {response.status_code})")
    if not data.get("ok"):
        retry_after = data.get("parameters", {}).get("retry_after", 5)
        raise BotError(data.get("error_code", response.status_code), retry_after)
    if "result" not in data:
        raise BotError(503, detail="Telegram response is missing a result")
    return data["result"]


async def wait_for_identity(client: httpx.AsyncClient) -> dict:
    while True:
        try:
            return await call(client, "getMe")
        except BotError as exc:
            delay = max(5, exc.retry_after)
            if exc.status in (401, 403, 404):
                delay = max(30, delay)
            logger.warning("Telegram getMe failed (%s); retry in %ss", exc, delay)
            await asyncio.sleep(delay)


async def handle_message(client: httpx.AsyncClient, message: dict) -> None:
    sender = message.get("from", {})
    chat = message.get("chat", {})
    telegram_id = sender.get("id")
    if not telegram_id or sender.get("is_bot") or chat.get("type") != "private" or chat.get("id") != telegram_id:
        return

    parts = message.get("text", "").split(maxsplit=1)
    command = parts[0].lower() if parts else ""
    if command in ("/start", f"/start@{bot_settings.bot_username.lower()}"):
        web_app_url = bot_settings.web_app_url.strip().rstrip("/")
        if not web_app_url:
            await call(client, "sendMessage", chat_id=telegram_id, text="Привязка Telegram временно недоступна.")
            return

        async with SessionLocal() as db:
            code = await issue_challenge(db, telegram_id, sender.get("username"))
        query = urlencode({"telegram_code": code})
        link_url = f"{web_app_url}/settings/notifications?{query}"
        link_url = link_url.replace("\\", "\\\\").replace(")", "\\)")
        text = (
            "📲 Перейдите по ссылке, чтобы привязать Telegram к своему аккаунту\\.\n\n"
            f"🔗 [Привязать Telegram]({link_url})\n\n"
            f"⏳ Ссылка действует *{int(CODE_TTL.total_seconds() / 60)} минут*\\."
        )
        await call(
            client,
            "sendMessage",
            chat_id=telegram_id,
            text=text,
            parse_mode="MarkdownV2",
            link_preview_options={"is_disabled": True},
        )
        return
    elif command in ("/id", f"/id@{bot_settings.bot_username.lower()}"):
        text = f"Ваш Telegram ID: {telegram_id}"
    else:
        text = "Отправьте /start, чтобы получить ссылку для привязки, или /id, чтобы узнать Telegram ID."
    await call(client, "sendMessage", chat_id=telegram_id, text=text)


async def poll(client: httpx.AsyncClient, started_at: int) -> None:
    offset = 0
    while True:
        try:
            updates = await call(client, "getUpdates", offset=offset, timeout=25, allowed_updates=["message"])
            for update in updates:
                message = update.get("message", {})
                if message.get("date", 0) < started_at:
                    offset = update["update_id"] + 1
                    continue
                try:
                    await handle_message(client, message)
                except BotError as exc:
                    if exc.status not in (400, 403):
                        raise
                    logger.warning("Telegram rejected a reply (%s)", exc)
                offset = update["update_id"] + 1
        except BotError as exc:
            logger.warning("Telegram polling failed (%s)", exc)
            await asyncio.sleep(exc.retry_after)
        except (SQLAlchemyError, PostgresError, InterfaceError, OSError) as exc:
            logger.error(
                "Database unavailable during Telegram polling (%s)",
                exc if isinstance(exc, OSError) else type(exc).__name__,
            )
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
    reminder = None
    if not enabled:
        error = "disabled"
    elif not telegram_id or version != notification.telegram_link_version:
        error = "binding_changed"
    else:
        reminder = await db.scalar(
            select(SubscriptionReminderDelivery).where(
                SubscriptionReminderDelivery.notification_id == notification.id
            )
        )
        try:
            if reminder is not None:
                hours = reminder.reminder_hours
                hours_label = "1 часа" if hours == 1 else f"{hours} часов"
                text = f"⏳ До окончания подписки осталось не более *{hours_label}*\\.\n\n"
                web_app_url = bot_settings.web_app_url.strip().rstrip("/")
                if web_app_url:
                    profile_url = f"{web_app_url}/profile".replace("\\", "\\\\").replace(")", "\\)")
                    text += (
                        "Перейдите по ссылке, чтобы продлить подписку\\.\n\n"
                        f"🔗 [Продлить подписку]({profile_url})"
                    )
                else:
                    text += "Продлите подписку в личном кабинете\\."

                await call(
                    client,
                    "sendMessage",
                    chat_id=telegram_id,
                    text=text,
                    parse_mode="MarkdownV2",
                    link_preview_options={"is_disabled": True},
                )
            else:
                await call(client, "sendMessage", chat_id=telegram_id, text=f"{notification.title}\n\n{notification.body}")
        except BotError as exc:
            if exc.status not in (400, 403):
                raise
            error = f"telegram_{exc.status}"
            logger.warning("Telegram rejected notification %s (%s)", notification.id, exc.status)

    processed_at = await db.scalar(select(func.clock_timestamp()))
    if error is None:
        notification.telegram_sent_at = processed_at
        if reminder is not None:
            reminder.sent_at = processed_at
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
            await asyncio.sleep(0.05 if delivered else bot_settings.notification_check_interval_sec)
        except BotError as exc:
            logger.warning("Telegram delivery failed (%s)", exc)
            await asyncio.sleep(exc.retry_after)
        except (SQLAlchemyError, PostgresError, InterfaceError, OSError) as exc:
            logger.error(
                "Database unavailable during Telegram delivery (%s)",
                exc if isinstance(exc, OSError) else type(exc).__name__,
            )
            await asyncio.sleep(5)


async def main() -> None:
    started_at = int(time.time())
    token = bot_settings.bot_token.get_secret_value().strip()
    if not token or not bot_settings.bot_username:
        raise SystemExit("Set TELEGRAM__BOT_TOKEN and TELEGRAM__BOT_USERNAME in bot/.env")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    base_url = f"https://api.telegram.org/bot{token}/"
    try:
        async with httpx.AsyncClient(base_url=base_url) as client:
            identity = await wait_for_identity(client)
            if identity["username"].lower() != bot_settings.bot_username.lower():
                raise SystemExit("TELEGRAM__BOT_USERNAME does not match the token")
            logger.info("Telegram bot started")
            async with asyncio.TaskGroup() as group:
                group.create_task(poll(client, started_at))
                group.create_task(deliver_notifications(client))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
