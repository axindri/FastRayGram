from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.crud import users
from backend.app.accounts.model.users import User
from backend.app.notifications.schema.notifications import NotificationSettings
from backend.app.notifications.service.notifications import NotificationService, get_notification_service
from backend.app.notifications.schema.telegram_delivery import DeliveryResult, TelegramDelivery
from backend.app.notifications.service.subscription_reminders import check_user
from backend.app.notifications.service.telegram_delivery import complete_delivery, next_delivery
from backend.app.subscriptions.service.xui import XuiService, get_xui_service
from backend.database.session import get_db

router = APIRouter()


@router.post("/deliveries/next")
async def next_notification(db: AsyncSession = Depends(get_db)) -> TelegramDelivery | None:
    return await next_delivery(db)


@router.post("/deliveries/{notification_id}/complete", status_code=204)
async def complete(notification_id: int, payload: DeliveryResult, db: AsyncSession = Depends(get_db)) -> None:
    await complete_delivery(db, notification_id, payload)


@router.get("/subscription-users")
async def subscription_users(db: AsyncSession = Depends(get_db)) -> list[int]:
    return [user_id for user_id, _ in await users.list_subscription_users(db)]


@router.post("/subscription-users/{user_id}/check", status_code=204)
async def check_subscription(
    user_id: int, db: AsyncSession = Depends(get_db), xui: XuiService = Depends(get_xui_service)
) -> None:
    await check_user(db, xui, user_id)


async def verified_user(telegram_id: int, db: AsyncSession = Depends(get_db)) -> User:
    user = await users.lock_verified_telegram_user(db, telegram_id)
    if user is None:
        raise HTTPException(404, "Telegram не привязан")
    return user


@router.get("/accounts/{telegram_id}/notifications")
async def notification_settings(user: User = Depends(verified_user)) -> NotificationSettings:
    return NotificationSettings(telegram_enabled=user.telegram_notifications_enabled)


@router.put("/accounts/{telegram_id}/notifications")
async def change_notifications(
    payload: NotificationSettings, user: User = Depends(verified_user), db: AsyncSession = Depends(get_db),
    service: NotificationService = Depends(get_notification_service),
) -> NotificationSettings:
    return await service.update_settings(db, user, payload)


@router.get("/accounts/{telegram_id}/subscription")
async def subscription_status(user: User = Depends(verified_user), xui: XuiService = Depends(get_xui_service)) -> dict | None:
    client = await xui.get_client_by_email(user.username)
    if client is None:
        return None
    return {"enabled": client.enable, "expires_at": int(client.expiry_datetime.timestamp())}
