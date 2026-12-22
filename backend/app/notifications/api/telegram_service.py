from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.crud import users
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
