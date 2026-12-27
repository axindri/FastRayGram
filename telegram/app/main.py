import asyncio
import time

import httpx

from app.api import api_client
from app.client import BotError, call, wait_for_identity
from app.config import settings
from app.delivery import deliver_notifications
from app.logger import logger
from app.polling import poll


async def configure_menu(client: httpx.AsyncClient) -> None:
    commands = [
        {"command": "start", "description": "Привязать Telegram"},
        {"command": "status", "description": "Моя подписка"},
        {"command": "notifications", "description": "Настроить уведомления"},
        {"command": "login", "description": "Заменить ссылку для входа"},
        {"command": "id", "description": "Показать мой Telegram ID"},
    ]
    while True:
        try:
            await call(client, "setMyCommands", commands=commands, scope={"type": "all_private_chats"})
            await call(client, "setChatMenuButton", menu_button={"type": "commands"})
            return
        except BotError as exc:
            logger.warning("Telegram menu setup failed (%s)", exc.status)
            await asyncio.sleep(max(5, exc.retry_after))


async def main() -> None:
    started_at = int(time.time())
    token = settings.bot_token.get_secret_value().strip()
    if not token:
        raise SystemExit("Set TELEGRAM__BOT_TOKEN in .env")
    async with httpx.AsyncClient(base_url=f"https://api.telegram.org/bot{token}/") as client, api_client() as api:
        identity = await wait_for_identity(client)
        if identity["username"].lower() != settings.bot_username.lower():
            raise SystemExit("APP__TELEGRAM_BOT_USERNAME does not match the token")
        logger.info("Telegram bot started")
        async with asyncio.TaskGroup() as group:
            group.create_task(configure_menu(client))
            group.create_task(poll(client, api, started_at))
            group.create_task(deliver_notifications(client, api))


if __name__ == "__main__":
    asyncio.run(main())
