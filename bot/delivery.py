import asyncio

import httpx
from asyncpg import InterfaceError, PostgresError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.notifications.crud import notifications as notifications_crud
from backend.app.notifications.crud import reminders as reminders_crud
from backend.app.security.crud import challenges as challenges_crud
from backend.core.logger import logger
from backend.database.clock import database_now
from backend.database.session import SessionLocal
from bot.client import BotError, call
from bot.config import bot_settings


async def deliver_one(db: AsyncSession, client: httpx.AsyncClient) -> bool:
    row = await notifications_crud.lock_next_delivery(db)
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
        reminder = await reminders_crud.get_by_notification(db, notification.id)
        try:
            if reminder is not None:
                hours = reminder.reminder_hours
                hours_label = "1 часа" if hours == 1 else f"{hours} часов"
                text = f"⏳ До окончания подписки осталось не более *{hours_label}*\\.\n\n"
                web_app_url = bot_settings.web_app_url.strip().rstrip("/")
                if web_app_url:
                    profile_url = f"{web_app_url}/profile".replace("\\", "\\\\").replace(")", "\\)")
                    text += f"Перейдите по ссылке, чтобы продлить подписку\\.\n\n🔗 [Продлить подписку]({profile_url})"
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
                await call(
                    client, "sendMessage", chat_id=telegram_id, text=f"{notification.title}\n\n{notification.body}"
                )
        except BotError as exc:
            if exc.status not in (400, 403):
                raise
            error = f"telegram_{exc.status}"
            logger.warning("Telegram rejected notification %s (%s)", notification.id, exc.status)

    processed_at = await database_now(db)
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
                    await challenges_crud.delete_expired(db)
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
