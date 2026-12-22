from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.notifications.model.notifications import Notification


async def list_for_user(db: AsyncSession, user_id: int) -> list[tuple[Notification, str]]:
    result = await db.execute(
        select(Notification, User.username)
        .join(User, User.id == Notification.user_id)
        .where(Notification.user_id == user_id)
        .order_by(Notification.id.desc())
    )
    rows = result.all()
    return [(notification, username) for notification, username in rows]


async def list_grouped(
    db: AsyncSession, page: int, limit: int
) -> tuple[list[tuple[int, str, datetime]], list[tuple[Notification, str]], int, int]:
    grouped_users = (
        select(
            Notification.user_id.label("user_id"),
            func.max(Notification.created_at).label("latest_created_at"),
            func.max(Notification.id).label("latest_id"),
        )
        .group_by(Notification.user_id)
        .subquery()
    )
    total = await db.scalar(select(func.count()).select_from(grouped_users)) or 0
    offset = (max(1, page) - 1) * limit

    user_result = await db.execute(
        select(grouped_users.c.user_id, User.username, grouped_users.c.latest_created_at)
        .join(User, User.id == grouped_users.c.user_id)
        .order_by(grouped_users.c.latest_created_at.desc(), grouped_users.c.latest_id.desc())
        .offset(offset)
        .limit(limit)
    )
    user_rows = user_result.all()
    user_ids = [row.user_id for row in user_rows]
    if not user_ids:
        return [], [], total, page

    notifications_result = await db.execute(
        select(Notification, User.username)
        .join(User, User.id == Notification.user_id)
        .where(Notification.user_id.in_(user_ids))
        .order_by(Notification.created_at.desc(), Notification.id.desc())
    )
    users = [(row.user_id, row.username, row.latest_created_at) for row in user_rows]
    notifications = [(notification, username) for notification, username in notifications_result.all()]
    return users, notifications, total, page


async def disable_pending(db: AsyncSession, user_id: int) -> None:
    await db.execute(
        update(Notification)
        .where(Notification.user_id == user_id, Notification.telegram_link_version.is_not(None))
        .values(telegram_link_version=None, telegram_failed_at=func.clock_timestamp(), telegram_error="disabled")
    )


async def get_next_delivery(db: AsyncSession) -> tuple[Notification, int | None, datetime | None, bool] | None:

    result = await db.execute(
        select(Notification, User.telegram_id, User.telegram_verified_at, User.telegram_notifications_enabled)
        .join(User, User.id == Notification.user_id)
        .where(Notification.telegram_link_version.is_not(None))
        .order_by(Notification.id)
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    row = result.first()
    return tuple(row) if row is not None else None


async def lock_delivery(db: AsyncSession, notification_id: int) -> Notification | None:
    return await db.get(Notification, notification_id, with_for_update=True)
