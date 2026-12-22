from dataclasses import dataclass
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.crud import users as users_crud
from backend.app.accounts.model.users import User
from backend.app.notifications.crud import notifications as notifications_crud
from backend.app.notifications.model.notifications import Notification
from backend.app.notifications.schema.notifications import (
    BROADCAST_NOTIFICATION_BODY_MAX_LENGTH,
    NOTIFICATION_BODY_MAX_LENGTH,
    NOTIFICATION_TITLE_MAX_LENGTH,
    NOTIFICATION_TITLE_TOO_LONG,
    CreateBroadcastNotificationsResponse,
    CreateNotificationRequest,
    NotificationResponse,
    NotificationSettings,
    UserNotificationsGroupResponse,
)
from backend.core.enums import Role


def telegram_delivery_version(user: User) -> datetime | None:
    if user.telegram_notifications_enabled and user.telegram_id is not None:
        return user.telegram_verified_at
    return None


@dataclass
class NotificationService:
    async def list_personal(self, db: AsyncSession, user: User) -> list[NotificationResponse]:
        if user.role == Role.SUPERUSER:
            return []
        return await self.list_for_user(db, user.id)

    async def update_settings(
        self, db: AsyncSession, user: User, payload: NotificationSettings
    ) -> NotificationSettings:
        if user.role == Role.SUPERUSER:
            raise HTTPException(403, "Forbidden")
        await self.set_telegram_enabled(db, user.id, payload.telegram_enabled)
        return payload

    async def list_for_user(self, db: AsyncSession, user_id: int) -> list[NotificationResponse]:
        rows = await notifications_crud.list_for_user(db, user_id)
        return [self._to_response(notification, username) for notification, username in rows]

    async def list_all(
        self,
        db: AsyncSession,
        page: int = 1,
        limit: int = 20,
    ) -> tuple[list[UserNotificationsGroupResponse], int, int]:
        user_rows, notifications, total, page = await notifications_crud.list_grouped(db, page, limit)
        user_ids = [user_id for user_id, _, _ in user_rows]
        notifications_by_user: dict[int, list[NotificationResponse]] = {user_id: [] for user_id in user_ids}
        for notification, username in notifications:
            notifications_by_user[notification.user_id].append(self._to_response(notification, username))

        items = [
            UserNotificationsGroupResponse(
                user_id=user_id,
                username=username,
                latest_created_at=latest_created_at,
                notifications=notifications_by_user[user_id],
            )
            for user_id, username, latest_created_at in user_rows
        ]
        return items, total, page

    async def create(
        self, db: AsyncSession, payload: CreateNotificationRequest
    ) -> NotificationResponse | CreateBroadcastNotificationsResponse:
        title = payload.title.strip()
        body = payload.body.strip()
        max_body_length = BROADCAST_NOTIFICATION_BODY_MAX_LENGTH if payload.all_users else NOTIFICATION_BODY_MAX_LENGTH
        self._ensure_lengths(title, body, max_body_length)

        if payload.all_users:
            recipients = await users_crud.list_for_update(db)
            if not recipients:
                raise HTTPException(status_code=400, detail="No users found")

            db.add_all(
                Notification(
                    user_id=user.id, title=title, body=body, telegram_link_version=telegram_delivery_version(user)
                )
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

    def _ensure_lengths(self, title: str, body: str, max_body_length: int) -> None:
        if title is not None and len(title) > NOTIFICATION_TITLE_MAX_LENGTH:
            raise HTTPException(status_code=422, detail=NOTIFICATION_TITLE_TOO_LONG)
        if len(body) > max_body_length:
            raise HTTPException(
                status_code=422, detail=f"Notification text must not exceed {max_body_length} characters"
            )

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
        user = await users_crud.lock_by_id(db, user_id)
        if user is None:
            raise HTTPException(404, "User not found")
        user.telegram_notifications_enabled = enabled
        if not enabled:
            await notifications_crud.disable_pending(db, user_id)
        await db.commit()

    async def _get_user_by_username(self, db: AsyncSession, username: str) -> User:
        user = await users_crud.lock_by_username(db, username.strip())
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        return user


def get_notification_service() -> NotificationService:
    return NotificationService()
