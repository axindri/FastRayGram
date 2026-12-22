from datetime import datetime

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.notifications.model.notifications import (
    Notification,
    SubscriptionReminderDelivery,
)


async def get_reminder(
    db: AsyncSession, user_id: int, expires_at: datetime, hours: int
) -> SubscriptionReminderDelivery | None:
    return await db.get(SubscriptionReminderDelivery, (user_id, expires_at, hours))


async def get_by_notification(db: AsyncSession, notification_id: int) -> SubscriptionReminderDelivery | None:
    return await db.scalar(
        select(SubscriptionReminderDelivery).where(SubscriptionReminderDelivery.notification_id == notification_id)
    )


async def cancel_pending(
    db: AsyncSession,
    user_id: int,
    now: datetime,
    *,
    different_expiry: datetime | None = None,
    exact_expiry: datetime | None = None,
    above_hours: int | None = None,
) -> None:
    query = select(SubscriptionReminderDelivery).where(
        SubscriptionReminderDelivery.user_id == user_id,
        SubscriptionReminderDelivery.sent_at.is_(None),
    )
    if different_expiry is not None:
        query = query.where(SubscriptionReminderDelivery.subscription_expires_at != different_expiry)
    if exact_expiry is not None:
        query = query.where(SubscriptionReminderDelivery.subscription_expires_at == exact_expiry)
    if above_hours is not None:
        query = query.where(SubscriptionReminderDelivery.reminder_hours > above_hours)
    pending = (await db.execute(query)).scalars().all()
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
        await db.execute(
            delete(SubscriptionReminderDelivery).where(
                SubscriptionReminderDelivery.notification_id.in_(notification_ids)
            )
        )
