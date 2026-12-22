from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.notifications.crud import notifications, reminders
from backend.app.notifications.schema.telegram_delivery import DeliveryResult, TelegramDelivery
from backend.database.clock import database_now

async def next_delivery(db: AsyncSession) -> TelegramDelivery | None:
    while True:
        row = await notifications.get_next_delivery(db)
        if row is None:
            return None
        notification, telegram_id, version, enabled = row
        if not enabled or not telegram_id or version != notification.telegram_link_version:
            notification.telegram_failed_at = await database_now(db)
            notification.telegram_error = "disabled" if not enabled else "binding_changed"
            notification.telegram_link_version = None
            await db.commit()
            continue

        reminder = await reminders.get_by_notification(db, notification.id)
        return TelegramDelivery(
            id=notification.id,
            telegram_id=telegram_id,
            title=notification.title,
            body=notification.body,
            reminder_hours=reminder.reminder_hours if reminder else None,
        )


async def complete_delivery(db: AsyncSession, notification_id: int, result: DeliveryResult) -> None:
    notification = await notifications.lock_delivery(db, notification_id)
    if notification is None:
        raise HTTPException(404, "Notification not found")
    if notification.telegram_link_version is None:
        return

    processed_at = await database_now(db)
    if result.error is None:
        notification.telegram_sent_at = processed_at
        reminder = await reminders.get_by_notification(db, notification.id)
        if reminder is not None:
            reminder.sent_at = processed_at
    else:
        notification.telegram_failed_at = processed_at
        notification.telegram_error = result.error
    notification.telegram_link_version = None
    await db.commit()
