"""Poll 3X-UI for every user's current subscription expiry."""

import asyncio

from bot.config import subscription_settings
from src.app.notifications.service.subscription_reminders import check_reminders
from src.app.subscriptions.service.xui import get_xui_service
from src.core.logger import logger
from src.database.session import engine


async def main() -> None:
    xui = await get_xui_service()
    interval = subscription_settings.check_interval_sec
    request_interval = subscription_settings.request_interval_sec
    logger.info(
        "Subscription worker started (check_interval=%ss, request_interval=%ss)",
        interval,
        request_interval,
    )
    try:
        while True:
            try:
                await check_reminders(xui, request_interval)
            except Exception:
                logger.exception("Subscription reminder check failed")
            await asyncio.sleep(interval)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
