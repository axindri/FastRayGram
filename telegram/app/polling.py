import asyncio
import re
from urllib.parse import urlencode

import httpx
from app.api import ApiError, request
from app.client import BotError, call
from app.config import settings
from app.logger import logger


async def handle_message(client: httpx.AsyncClient, api: httpx.AsyncClient, message: dict) -> None:
    sender = message.get("from", {})
    chat = message.get("chat", {})
    telegram_id = sender.get("id")
    if not telegram_id or sender.get("is_bot") or chat.get("type") != "private" or chat.get("id") != telegram_id:
        return

    parts = message.get("text", "").split(maxsplit=1)
    command = parts[0].lower() if parts else ""
    if command in ("/start", f"/start@{settings.bot_username.lower()}"):
        website_url = settings.website_url.strip().rstrip("/")
        if not website_url:
            await call(client, "sendMessage", chat_id=telegram_id, text="Привязка Telegram временно недоступна.")
            return

        challenge = await request(api, "POST", "challenges", json={"telegram_id": telegram_id, "username": sender.get("username")})
        start_payload = parts[1].strip() if len(parts) > 1 else ""
        registration_code = ""
        registration_username = ""
        if named := re.fullmatch(r"r_([A-Za-z0-9]{1,32})_([A-Za-z0-9_-]{1,48})", start_payload):
            registration_username, registration_code = named.group(1), named.group(2)
        elif start_payload.startswith("register_"):
            candidate = start_payload.removeprefix("register_")
            if re.fullmatch(r"[A-Za-z0-9_-]{1,48}", candidate):
                registration_code = candidate
        if registration_code:
            query_params = {"code": registration_code, "telegram_code": challenge["code"]}
            if registration_username:
                query_params["username"] = registration_username
            query = urlencode(query_params)
            link_url = f"{website_url}/register?{query}"
            instruction = "📲 Перейдите по ссылке, чтобы продолжить регистрацию и привязать Telegram\\."
            link_label = "Продолжить регистрацию"
        else:
            query = urlencode({"telegram_code": challenge["code"]})
            link_url = f"{website_url}/settings/telegram?{query}"
            instruction = "📲 Перейдите по ссылке, чтобы привязать Telegram к своему аккаунту\\."
            link_label = "Привязать Telegram"
        link_url = link_url.replace("\\", "\\\\").replace(")", "\\)")
        text = (
            f"{instruction}\n\n"
            f"🔗 [{link_label}]({link_url})\n\n"
            f"⏳ Ссылка действует *{challenge['ttl_seconds'] // 60} минут*\\."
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
    elif command in ("/id", f"/id@{settings.bot_username.lower()}"):
        text = f"Ваш Telegram ID: {telegram_id}"
    else:
        text = "Отправьте /start, чтобы получить ссылку для привязки, или /id, чтобы узнать Telegram ID."
    await call(client, "sendMessage", chat_id=telegram_id, text=text)


async def poll(client: httpx.AsyncClient, api: httpx.AsyncClient, started_at: int) -> None:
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
                    await handle_message(client, api, message)
                except BotError as exc:
                    if exc.status not in (400, 403):
                        raise
                    logger.warning("Telegram rejected a reply (%s)", exc)
                offset = update["update_id"] + 1
        except BotError as exc:
            logger.warning("Telegram polling failed (%s)", exc)
            await asyncio.sleep(exc.retry_after)
        except ApiError as exc:
            logger.warning("Application API unavailable during Telegram polling (%s)", exc)
            await asyncio.sleep(5)
