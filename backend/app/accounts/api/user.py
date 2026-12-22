from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.accounts.schema.users import UserProfileResponse
from backend.app.accounts.service.users import UserService, get_user_service
from backend.app.notifications.schema.notifications import (
    NotificationResponse,
    NotificationSettings,
)
from backend.app.notifications.service.notifications import (
    NotificationService,
    get_notification_service,
)
from backend.app.subscriptions.schema.xui import ClientResponse
from backend.core.deps import get_current_user
from backend.database.session import get_db

router = APIRouter(prefix="/user", tags=["user"])


@router.get("/me")
async def get_me(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
    user_service: UserService = Depends(get_user_service),
) -> UserProfileResponse:
    return await user_service.get_profile(db, user)


@router.get("/xui-me")
async def get_xui_me(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
    user_service: UserService = Depends(get_user_service),
) -> ClientResponse:
    return await user_service.get_xui_user_profile_by_id(db, user.id)


@router.post("/refresh-token")
async def refresh_my_token(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
    user_service: UserService = Depends(get_user_service),
) -> str:
    return await user_service.refresh_own_token(db, user)


@router.get("/notifications")
async def list_my_notifications(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
    notification_service: NotificationService = Depends(get_notification_service),
) -> list[NotificationResponse]:
    return await notification_service.list_personal(db, user)


@router.put("/notification-settings")
async def update_notification_settings(
    payload: NotificationSettings,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
    notification_service: NotificationService = Depends(get_notification_service),
) -> NotificationSettings:
    return await notification_service.update_settings(db, user, payload)
