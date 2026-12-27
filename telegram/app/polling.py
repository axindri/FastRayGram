import asyncio
import re
import time
from datetime import datetime, timezone, timedelta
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
    elif command in ("/login", f"/login@{settings.bot_username.lower()}"):
        await call(client, "sendMessage", chat_id=telegram_id,
                   text="Заменить ссылку для входа? Предыдущая перестанет действовать.",
                   reply_markup={"inline_keyboard": [[{"text": "Заменить", "callback_data": "login:yes"},
                                                     {"text": "Отмена", "callback_data": "login:no"}]]})
        return
    elif command.removesuffix(f"@{settings.bot_username.lower()}") in ("/status", "/notifications"):
        try:
            if command.split("@")[0] == "/notifications":
                state = await request(api, "GET", f"accounts/{telegram_id}/notifications")
                await call(client, "sendMessage", chat_id=telegram_id, **notification_message(state))
            else:
                status = await request(api, "GET", f"accounts/{telegram_id}/subscription")
                await call(client, "sendMessage", chat_id=telegram_id, text=status_text(status),
                           reply_markup={"inline_keyboard": [[{"text": "Продлить", "url": f"{settings.website_url.rstrip('/')}/profile"}]]})
        except ApiError as exc:
            await call(client, "sendMessage", chat_id=telegram_id, text=api_error_text(exc))
        return
    elif command in ("/id", f"/id@{settings.bot_username.lower()}"):
        text = f"Ваш Telegram ID: {telegram_id}"
    else:
        text = "Отправьте /start, чтобы получить ссылку для привязки, /login для новой ссылки входа или /id для Telegram ID."
    await call(client, "sendMessage", chat_id=telegram_id, text=text)


def api_error_text(exc: ApiError) -> str:
    if exc.status == 404:
        return "Сначала привяжите Telegram к аккаунту через /start."
    return "Сервис временно недоступен. Повторите команду позже."


def notification_message(state: dict) -> dict:
    enabled = state["telegram_enabled"]
    button = {"text": "Выключить", "callback_data": "notify:off"} if enabled else {
        "text": "Включить", "callback_data": "notify:on"}
    return {"text": "Уведомления включены." if enabled else "Уведомления выключены.",
            "reply_markup": {"inline_keyboard": [[button]]}}


def status_text(status: dict | None) -> str:
    if status is None:
        return "Подписка не найдена."
    if not status["enabled"]:
        return "Подписка отключена."
    expiry = status["expires_at"]
    if expiry == 0:
        return "Подписка активна без ограничения по времени."
    if expiry < 0:
        return "Срок подписки начнёт отсчитываться после подключения."
    date = datetime.fromtimestamp(expiry, timezone(timedelta(hours=3))).strftime("%d.%m.%Y %H:%M МСК")
    remaining = expiry - time.time()
    if remaining <= 0:
        return f"Подписка закончилась {date}."
    hours = int(remaining // 3600)
    duration = f"{hours // 24} дн. {hours % 24} ч." if hours >= 24 else f"{hours} ч." if hours else "меньше часа"
    return f"Подписка активна до {date}. Осталось {duration}"


async def handle_callback(client, api, query):
    chat = query.get("message", {}).get("chat", {})
    uid = query.get("from", {}).get("id")
    await call(client, "answerCallbackQuery", callback_query_id=query["id"])
    if not uid or chat.get("type") != "private" or chat.get("id") != uid:
        return
    target = {"chat_id": uid, "message_id": query["message"]["message_id"]}
    action = query.get("data")
    try:
        if action == "login:no":
            await call(client, "editMessageText", **target, text="Замена ссылки отменена.")
        elif action == "login:yes":
            await call(client, "editMessageText", **target, text="Получаем новую ссылку…")
            token = await request(api, "POST", f"login-link/{uid}")
            url = settings.website_url.rstrip("/") + "/?" + urlencode({"authToken": token})
            await call(client, "sendMessage", chat_id=uid, text=f"Новая ссылка для входа\n\n{url}",
                       protect_content=True, link_preview_options={"is_disabled": True})
        elif action in ("notify:on", "notify:off"):
            state = await request(api, "PUT", f"accounts/{uid}/notifications", json={"telegram_enabled": action == "notify:on"})
            await call(client, "editMessageText", **target, **notification_message(state))
    except ApiError as exc:
        await call(client, "sendMessage", chat_id=uid, text=api_error_text(exc))


async def poll(client: httpx.AsyncClient, api: httpx.AsyncClient, started_at: int) -> None:
    offset = 0
    while True:
        try:
            updates = await call(client, "getUpdates", offset=offset, timeout=25, allowed_updates=["message", "callback_query"])
            for update in updates:
                if query := update.get("callback_query"):
                    offset = update["update_id"] + 1
                    if query.get("message", {}).get("date", 0) < started_at:
                        await call(client, "answerCallbackQuery", callback_query_id=query["id"], text="Отправьте команду ещё раз.")
                        continue
                    try:
                        await handle_callback(client, api, query)
                    except BotError as exc:
                        logger.warning("Telegram callback failed (%s)", exc.status)
                    continue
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
