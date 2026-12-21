import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.logger import logger
from src.models.notifications import Notification, SubscriptionReminderDelivery
from src.models.users import User
from src.services.db import SessionLocal
from src.services.notifications import telegram_delivery_version
from src.services.xui import XuiService

REMINDER_HOURS = (1, 12, 24)


async def sync_reminder(db: AsyncSession, user_id: int, expires_at: datetime | None) -> None:
    user = await db.get(User, user_id, with_for_update=True, populate_existing=True)
    if user is None:
        return

    now = await db.scalar(select(func.clock_timestamp()))
    pending = select(SubscriptionReminderDelivery).where(
        SubscriptionReminderDelivery.user_id == user_id,
        SubscriptionReminderDelivery.sent_at.is_(None),
    )
    if expires_at is None or expires_at <= now:
        await cancel_pending_reminders(db, pending, now)
        await db.commit()
        return

    remaining = expires_at - now
    hours = next((hours for hours in REMINDER_HOURS if remaining <= timedelta(hours=hours)), None)

    # Avoid sending obsolete reminders after a renewal or a long delivery outage.
    await cancel_pending_reminders(db, pending.where(SubscriptionReminderDelivery.subscription_expires_at != expires_at), now)
    if hours is not None:
        await cancel_pending_reminders(
            db,
            pending.where(SubscriptionReminderDelivery.subscription_expires_at == expires_at)
            .where(SubscriptionReminderDelivery.reminder_hours > hours),
            now,
        )
        already_sent = await db.get(
            SubscriptionReminderDelivery,
            (user.id, expires_at, hours),
        )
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


async def cancel_pending_reminders(db: AsyncSession, pending_query, now: datetime) -> None:
    pending = (await db.execute(pending_query)).scalars().all()
    notification_ids = [reminder.notification_id for reminder in pending]
    if notification_ids:
        await db.execute(
            update(Notification)
            .where(Notification.id.in_(notification_ids), Notification.telegram_link_version.is_not(None))
            .values(
                telegram_link_version=None,
                telegram_failed_at=now,
                telegram_error="subscription_changed",
            )
        )
        await db.execute(delete(SubscriptionReminderDelivery).where(SubscriptionReminderDelivery.notification_id.in_(notification_ids)))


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
        result = await db.execute(select(User.id, User.username).order_by(User.id))
        users = result.all()
    for index, (user_id, username) in enumerate(users):
        successful = await check_user(xui, user_id, username)
        if successful and index < len(users) - 1:
            await asyncio.sleep(request_interval_seconds)
