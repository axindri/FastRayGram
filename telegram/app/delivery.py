import asyncio

import httpx

from app.api import ApiError, request
from app.client import BotError, call
from app.config import settings
from app.logger import logger


async def deliver_one(client: httpx.AsyncClient, api: httpx.AsyncClient) -> bool:
    notification = await request(api, "POST", "deliveries/next")
    if notification is None:
        return False

    error = None
    try:
        hours = notification["reminder_hours"]
        if hours is not None:
            hours_label = "1 часа" if hours == 1 else f"{hours} часов"
            profile_url = f"{settings.website_url.rstrip('/')}/profile".replace("\\", "\\\\").replace(")", "\\)")
            text = (
                f"⏳ До окончания подписки осталось не более *{hours_label}*\\.\n\n"
                f"Перейдите по ссылке, чтобы продлить подписку\\.\n\n🔗 [Продлить подписку]({profile_url})"
            )
            await call(client, "sendMessage", chat_id=notification["telegram_id"], text=text,
                       parse_mode="MarkdownV2", link_preview_options={"is_disabled": True})
        else:
            await call(client, "sendMessage", chat_id=notification["telegram_id"],
                       text=f"{notification['title']}\n\n{notification['body']}")
    except BotError as exc:
        if exc.status not in (400, 403):
            raise
        error = f"telegram_{exc.status}"
        logger.warning("Telegram rejected notification %s (%s)", notification["id"], exc.status)

    while True:
        try:
            await request(api, "POST", f"deliveries/{notification['id']}/complete",
                          json={"error": error})
            break
        except ApiError as exc:
            if exc.status == 404:
                logger.warning("Notification %s removed", notification["id"])
                break
            logger.warning("Could not confirm Telegram delivery (%s)", exc)
            await asyncio.sleep(5)
    return True


async def deliver_notifications(client: httpx.AsyncClient, api: httpx.AsyncClient) -> None:
    next_cleanup = 0.0
    loop = asyncio.get_running_loop()
    while True:
        try:
            if loop.time() >= next_cleanup:
                await request(api, "POST", "challenges/cleanup")
                next_cleanup = loop.time() + 60
            delivered = await deliver_one(client, api)
            await asyncio.sleep(0.05 if delivered else settings.notification_check_interval_sec)
        except BotError as exc:
            logger.warning("Telegram delivery failed (%s)", exc)
            await asyncio.sleep(exc.retry_after)
        except ApiError as exc:
            logger.warning("Application API unavailable during Telegram delivery (%s)", exc)
            await asyncio.sleep(5)
