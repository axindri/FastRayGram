from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.notifications.schema.notifications import (
    CreateBroadcastNotificationsResponse,
    CreateNotificationRequest,
    NotificationResponse,
    UserNotificationsGroupResponse,
)
from backend.app.notifications.service.notifications import (
    NotificationService,
    get_notification_service,
)
from backend.common.pagination import PaginatedResponse, build_paginated_response
from backend.database.session import get_db

router = APIRouter(tags=["admin:notifications"])


@router.get("/notifications")
async def list_notifications(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    notification_service: NotificationService = Depends(get_notification_service),
) -> PaginatedResponse[UserNotificationsGroupResponse]:
    items, total, page = await notification_service.list_all(db, page=page, limit=limit)
    return build_paginated_response(items, total, page, limit)


@router.post("/notifications")
async def create_notification(
    payload: CreateNotificationRequest,
    db: AsyncSession = Depends(get_db),
    notification_service: NotificationService = Depends(get_notification_service),
) -> NotificationResponse | CreateBroadcastNotificationsResponse:
    return await notification_service.create(db, payload)
