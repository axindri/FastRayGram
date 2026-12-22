"""One long-polling process per Telegram bot token."""

import asyncio
import logging
import time

import httpx

from backend.core.logger import logger
from backend.database.session import engine
from bot.client import wait_for_identity
from bot.config import bot_settings
from bot.delivery import deliver_notifications
from bot.polling import poll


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
