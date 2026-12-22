import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.crud import users as users_crud
from backend.app.notifications.crud import reminders as reminders_crud
from backend.app.notifications.model.notifications import (
    Notification,
    SubscriptionReminderDelivery,
)
from backend.app.notifications.service.notifications import telegram_delivery_version
from backend.app.subscriptions.service.xui import XuiService
from backend.core.logger import logger
from backend.database.clock import database_now
from backend.database.session import SessionLocal

REMINDER_HOURS = (1, 12, 24)


async def sync_reminder(db: AsyncSession, user_id: int, expires_at: datetime | None) -> None:
    user = await users_crud.lock_by_id(db, user_id)
    if user is None:
        return

    now = await database_now(db)
    if expires_at is None or expires_at <= now:
        await reminders_crud.cancel_pending(db, user_id, now)
        await db.commit()
        return

    remaining = expires_at - now
    hours = next((hours for hours in REMINDER_HOURS if remaining <= timedelta(hours=hours)), None)

    # Avoid sending obsolete reminders after a renewal or a long delivery outage.
    await reminders_crud.cancel_pending(db, user_id, now, different_expiry=expires_at)
    if hours is not None:
        await reminders_crud.cancel_pending(db, user_id, now, exact_expiry=expires_at, above_hours=hours)
        already_sent = await reminders_crud.get_reminder(db, user.id, expires_at, hours)
        hours_label = "1 часа" if hours == 1 else f"{hours} часов"
        if already_sent is None:
            notification = Notification(
                user_id=user.id,
                title="Скоро закончится подписка",
                body=f"До окончания подписки осталось не более {hours_label}. Продлите её в личном кабинете.",
                telegram_link_version=telegram_delivery_version(user),
            )
            db.add(notification)
            await db.flush()
            db.add(
                SubscriptionReminderDelivery(
                    user_id=user.id,
                    subscription_expires_at=expires_at,
                    reminder_hours=hours,
                    notification_id=notification.id,
                )
            )
    await db.commit()


async def check_user(xui: XuiService, user_id: int, username: str) -> bool:
    try:
        client = await xui.get_client_by_email(username)
        expires_at = None
        if client is not None and client.enable and client.expiry_datetime.timestamp() > 0:
            # XuiService converts the provider's Unix timestamp to local time.
            expires_at = client.expiry_datetime.astimezone(UTC)
        async with SessionLocal() as db:
            await sync_reminder(db, user_id, expires_at)
        return True
    except Exception as exc:
        original = getattr(exc, "orig", None)
        if original is not None:
            sqlstate = getattr(original, "sqlstate", None)
            message = getattr(original, "message", None) or str(original)
            logger.warning(
                "Could not check subscription reminders for user %s (%s, SQLSTATE %s: %s)",
                user_id,
                type(exc).__name__,
                sqlstate or "unknown",
                message[:300],
            )
        else:
            logger.warning("Could not check subscription reminders for user %s (%s)", user_id, type(exc).__name__)
        return False


async def check_reminders(xui: XuiService, request_interval_seconds: float) -> None:
    async with SessionLocal() as db:
        users = await users_crud.list_subscription_users(db)
    for index, (user_id, username) in enumerate(users):
        successful = await check_user(xui, user_id, username)
        if successful and index < len(users) - 1:
            await asyncio.sleep(request_interval_seconds)
