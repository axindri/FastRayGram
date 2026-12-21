import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.logger import logger
from src.models.notifications import Notification
from src.models.users import User
from src.services.db import SessionLocal
from src.services.notifications import telegram_delivery_version
from src.services.xui import XuiService

REMINDER_HOURS = (1, 12, 24)
CONCURRENCY = 5


async def sync_reminder(db: AsyncSession, user_id: int, expires_at: datetime | None) -> None:
    user = await db.get(User, user_id, with_for_update=True, populate_existing=True)
    if user is None:
        return

    now = await db.scalar(select(func.clock_timestamp()))
    obsolete = (
        update(Notification)
        .where(
            Notification.user_id == user_id,
            Notification.subscription_expires_at.is_not(None),
            Notification.telegram_link_version.is_not(None),
        )
        .values(
            telegram_link_version=None,
            telegram_failed_at=now,
            telegram_error="subscription_changed",
        )
    )
    if expires_at is None or expires_at <= now:
        await db.execute(obsolete)
        await db.commit()
        return

    remaining = expires_at - now
    hours = next((hours for hours in REMINDER_HOURS if remaining <= timedelta(hours=hours)), None)

    # Avoid sending obsolete reminders after a renewal or a long delivery outage.
    await db.execute(obsolete.where(Notification.subscription_expires_at != expires_at))
    if hours is not None:
        await db.execute(obsolete.where(Notification.reminder_hours > hours).values(telegram_error="subscription_superseded"))
        hours_label = "1 часа" if hours == 1 else f"{hours} часов"
        await db.execute(
            insert(Notification)
            .values(
                user_id=user.id,
                title="Скоро закончится подписка",
                body=f"До окончания подписки осталось не более {hours_label}. Продлите её в личном кабинете.",
                subscription_expires_at=expires_at,
                reminder_hours=hours,
                telegram_link_version=telegram_delivery_version(user),
            )
            .on_conflict_do_nothing(
                index_elements=[Notification.user_id, Notification.subscription_expires_at, Notification.reminder_hours],
                index_where=Notification.subscription_expires_at.is_not(None),
            )
        )
    await db.commit()


async def check_user(xui: XuiService, user_id: int, username: str) -> None:
    try:
        client = await xui.get_client_by_email(username)
        expires_at = None
        if client is not None and client.enable and client.expiry_datetime.timestamp() > 0:
            # XuiService converts the provider's Unix timestamp to local time.
            expires_at = client.expiry_datetime.astimezone(UTC)
        async with SessionLocal() as db:
            await sync_reminder(db, user_id, expires_at)
    except Exception as exc:
        logger.warning("Could not check subscription reminders for user %s (%s)", user_id, type(exc).__name__)


async def check_reminders(xui: XuiService) -> None:
    async with SessionLocal() as db:
        result = await db.execute(select(User.id, User.username))
        users = result.all()
    for offset in range(0, len(users), CONCURRENCY):
        await asyncio.gather(
            *(check_user(xui, user_id, username) for user_id, username in users[offset:offset + CONCURRENCY])
        )
