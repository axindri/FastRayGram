from dataclasses import dataclass
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.schemas.notifications import (
    NOTIFICATION_BODY_MAX_LENGTH,
    NOTIFICATION_BODY_TOO_LONG,
    NOTIFICATION_TITLE_MAX_LENGTH,
    NOTIFICATION_TITLE_TOO_LONG,
    CreateBroadcastNotificationsResponse,
    CreateNotificationRequest,
    NotificationResponse,
    UpdateNotificationRequest,
    UserNotificationsGroupResponse,
)
from src.models.notifications import Notification
from src.models.users import User


def telegram_delivery_version(user: User) -> datetime | None:
    if user.telegram_notifications_enabled and user.telegram_id is not None:
        return user.telegram_verified_at
    return None


@dataclass
class NotificationService:
    async def list_for_user(self, db: AsyncSession, user_id: int) -> list[NotificationResponse]:
        result = await db.execute(
            select(Notification, User.username)
            .join(User, User.id == Notification.user_id)
            .where(Notification.user_id == user_id)
            .order_by(Notification.id.desc())
        )
        rows = result.all()
        return [self._to_response(notification, username) for notification, username in rows]

    async def list_all(
        self,
        db: AsyncSession,
        page: int = 1,
        limit: int = 20,
    ) -> tuple[list[UserNotificationsGroupResponse], int, int]:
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
            return [], total, page

        notifications_result = await db.execute(
            select(Notification, User.username)
            .join(User, User.id == Notification.user_id)
            .where(Notification.user_id.in_(user_ids))
            .order_by(Notification.created_at.desc(), Notification.id.desc())
        )
        notifications_by_user: dict[int, list[NotificationResponse]] = {user_id: [] for user_id in user_ids}
        for notification, username in notifications_result.all():
            notifications_by_user[notification.user_id].append(
                self._to_response(notification, username)
            )

        items = [
            UserNotificationsGroupResponse(
                user_id=row.user_id,
                username=row.username,
                latest_created_at=row.latest_created_at,
                notifications=notifications_by_user[row.user_id],
            )
            for row in user_rows
        ]
        return items, total, page

    async def create(
        self, db: AsyncSession, payload: CreateNotificationRequest
    ) -> NotificationResponse | CreateBroadcastNotificationsResponse:
        title = payload.title.strip()
        body = payload.body.strip()
        self._ensure_lengths(title, body)

        if payload.all_users:
            result = await db.execute(select(User).order_by(User.id).with_for_update().execution_options(populate_existing=True))
            recipients = result.scalars().all()
            if not recipients:
                raise HTTPException(status_code=400, detail="No users found")

            db.add_all(
                Notification(user_id=user.id, title=title, body=body, telegram_link_version=telegram_delivery_version(user))
                for user in recipients
            )
            await db.commit()
            return CreateBroadcastNotificationsResponse(created=len(recipients))

        user = await self._get_user_by_username(db, payload.username or "")
        notification = Notification(
            user_id=user.id,
            telegram_link_version=telegram_delivery_version(user),
            title=title,
            body=body,
        )
        db.add(notification)
        await db.commit()
        await db.refresh(notification)
        return self._to_response(notification, user.username)

    async def update(
        self,
        db: AsyncSession,
        notification_id: int,
        payload: UpdateNotificationRequest,
    ) -> NotificationResponse:
        notification = await self._get_by_id(db, notification_id)
        username = await self._username_for(db, notification.user_id)

        if payload.title is not None:
            title = payload.title.strip()
            self._ensure_lengths(title, None)
            notification.title = title
        if payload.body is not None:
            body = payload.body.strip()
            self._ensure_lengths(None, body)
            notification.body = body

        await db.commit()
        await db.refresh(notification)
        return self._to_response(notification, username)

    def _ensure_lengths(self, title: str | None, body: str | None) -> None:
        if title is not None and len(title) > NOTIFICATION_TITLE_MAX_LENGTH:
            raise HTTPException(status_code=422, detail=NOTIFICATION_TITLE_TOO_LONG)
        if body is not None and len(body) > NOTIFICATION_BODY_MAX_LENGTH:
            raise HTTPException(status_code=422, detail=NOTIFICATION_BODY_TOO_LONG)

    def _to_response(self, notification: Notification, username: str) -> NotificationResponse:
        return NotificationResponse(
            id=notification.id,
            user_id=notification.user_id,
            username=username,
            title=notification.title,
            body=notification.body,
            created_at=notification.created_at,
            updated_at=notification.updated_at,
            telegram_pending=notification.telegram_link_version is not None,
            telegram_sent_at=notification.telegram_sent_at,
            telegram_failed_at=notification.telegram_failed_at,
            telegram_error=notification.telegram_error,
        )

    async def set_telegram_enabled(self, db: AsyncSession, user_id: int, enabled: bool) -> None:
        user = await db.get(User, user_id, with_for_update=True, populate_existing=True)
        if user is None:
            raise HTTPException(404, "User not found")
        user.telegram_notifications_enabled = enabled
        if not enabled:
            await db.execute(
                update(Notification)
                .where(Notification.user_id == user_id, Notification.telegram_link_version.is_not(None))
                .values(
                    telegram_link_version=None,
                    telegram_failed_at=func.clock_timestamp(),
                    telegram_error="disabled",
                )
            )
        await db.commit()

    async def _get_by_id(self, db: AsyncSession, notification_id: int) -> Notification:
        result = await db.execute(select(Notification).where(Notification.id == notification_id))
        notification = result.scalar_one_or_none()
        if notification is None:
            raise HTTPException(status_code=404, detail="Notification not found")
        return notification

    async def _get_user_by_username(self, db: AsyncSession, username: str) -> User:
        result = await db.execute(select(User).where(User.username == username.strip()).with_for_update().execution_options(populate_existing=True))
        user = result.scalar_one_or_none()
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        return user

    async def _username_for(self, db: AsyncSession, user_id: int) -> str:
        result = await db.execute(select(User.username).where(User.id == user_id))
        return result.scalar_one_or_none() or ""


def get_notification_service() -> NotificationService:
    return NotificationService()
