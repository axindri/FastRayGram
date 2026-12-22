import asyncio
from urllib.parse import urlencode

import httpx
from asyncpg import InterfaceError, PostgresError
from sqlalchemy.exc import SQLAlchemyError

from backend.app.security.service.telegram import CODE_TTL, issue_challenge
from backend.core.logger import logger
from backend.database.session import SessionLocal
from bot.client import BotError, call
from bot.config import bot_settings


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
