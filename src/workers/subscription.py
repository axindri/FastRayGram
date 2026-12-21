"""Periodic subscription expiration checks."""

import asyncio

from src.core.logger import logger
from src.services.db import engine
from src.services.subscription_reminders import check_reminders
from src.services.xui import get_xui_service

CHECK_INTERVAL_SECONDS = 60


async def main() -> None:
    xui = await get_xui_service()
    logger.info("Subscription worker started (interval=%ss)", CHECK_INTERVAL_SECONDS)
    try:
        while True:
            try:
                await check_reminders(xui)
            except Exception:
                logger.exception("Subscription reminder check failed")
            await asyncio.sleep(CHECK_INTERVAL_SECONDS)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
