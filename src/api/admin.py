from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.deps import get_current_user, require_roles
from src.core.enums import Role
from src.core.payments import renewal_days_or_default
from src.core.settings import settings
from src.schemas.admin import AdminInvoiceResponse
from src.schemas.banners import AdminBannerResponse, CreateBannerRequest, UpdateBannerRequest
from src.schemas.common import PaginatedResponse, build_paginated_response
from src.schemas.fields import USERNAME_MAX_LENGTH
from src.schemas.hosting import InvoiceResponse
from src.schemas.notifications import (
    CreateBroadcastNotificationsResponse,
    CreateNotificationRequest,
    NotificationResponse,
    UpdateNotificationRequest,
    UserNotificationsGroupResponse,
)
from src.schemas.registration import (
    CreateRegistrationCodeRequest,
    ExtendRegistrationCodeRequest,
    RegistrationCodeResponse,
)
from src.schemas.security import ChallengeResponse, RateLimitResponse, TelegramBindingResponse
from src.schemas.telegram import AdminTelegramLinkRequest
from src.schemas.users import (
    AdminUserResponse,
    CreateUserRequest,
    UpdateUserMarkRequest,
    UpdateUserRoleRequest,
    UpdateUserRoleResponse,
    UserStatsResponse,
)
from src.models.users import User
from src.services.admin import AdminService, get_admin_service
from src.services.admin_security import list_bindings, list_challenges, list_rate_limits
from src.services.banners import BannerService, get_banner_service
from src.services.db import get_db
from src.services.hosting import HostingService, get_hosting_service
from src.services.notifications import NotificationService, get_notification_service
from src.services.registration import RegistrationService, get_registration_service
from src.services.telegram import admin_set_telegram
from src.services.users import UserService, get_user_service
from src.services.xui import XuiService, get_xui_service

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_roles(Role.SUPERUSER, Role.ADMIN))])


@router.get("/links")
async def admin_links() -> dict[str, str]:
    return {
        "swagger_url": "/docs",
        "xui_panel_url": settings.xui.url,
        "servers_url": settings.hosting.servers_url,
    }


@router.get("/users/stats")
async def get_user_stats(
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> UserStatsResponse:
    return await user_service.get_user_stats(db)


@router.get("/users")
async def list_users(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=USERNAME_MAX_LENGTH),
    user_id: int | None = Query(default=None, ge=1),
    role: Role | None = None,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> PaginatedResponse[AdminUserResponse]:
    items, total, page = await user_service.list_users(
        db, page=page, limit=limit, search=search, user_id=user_id, role=role
    )
    return build_paginated_response(items, total, page, limit)


@router.post("/users/create")
async def create_user(
    new_user: CreateUserRequest,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
    current_user: User = Depends(get_current_user),
) -> str:
    if new_user.role == Role.SUPERUSER:
        raise HTTPException(status_code=400, detail="Superuser cannot be created")
    if current_user.role == Role.ADMIN and new_user.role == Role.ADMIN:
        raise HTTPException(status_code=400, detail="Admin cannot create another admin")
    return await user_service.create(db, new_user)


@router.post("/users/{id}/refresh-token")
async def refresh_token(
    id: int,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> str:
    return await user_service.refresh_token(db, id)


@router.post("/users/{id}/role")
async def update_user_role(
    id: int,
    payload: UpdateUserRoleRequest,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
    current_user: User = Depends(get_current_user),
) -> UpdateUserRoleResponse:
    return await user_service.update_role(db, id, payload.role, current_user.role)


@router.post("/users/{id}/mark")
async def update_user_mark(
    id: int,
    payload: UpdateUserMarkRequest,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> AdminUserResponse:
    return await user_service.update_mark(db, id, payload.mark)


@router.put("/users/{id}/telegram")
async def update_user_telegram(
    id: int,
    payload: AdminTelegramLinkRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    user_service: UserService = Depends(get_user_service),
) -> AdminUserResponse:
    await admin_set_telegram(db, current_user, id, payload.telegram_id)
    return await user_service.get_admin_user(db, id)


@router.get("/users/get/{id}")
async def get_user(
    id: int,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> AdminUserResponse:
    return await user_service.get_admin_user(db, id)


@router.delete("/users/delete/{id}")
async def delete_user(
    id: int,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> None:
    return await user_service.delete(db, id)


@router.get("/invoices")
async def list_invoices(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    user_id: int | None = Query(default=None, ge=1),
    invoice_id: int | None = Query(default=None, ge=1),
    id: int | None = Query(default=None, ge=1),
    username: str | None = Query(default=None, max_length=USERNAME_MAX_LENGTH),
    db: AsyncSession = Depends(get_db),
    admin_service: AdminService = Depends(get_admin_service),
) -> PaginatedResponse[AdminInvoiceResponse]:
    items, total, page = await admin_service.get_invoices(
        db,
        page=page,
        limit=limit,
        user_id=user_id,
        invoice_id=invoice_id,
        invoice_db_id=id,
        username=username,
    )
    return build_paginated_response(items, total, page, limit)


@router.get("/invoices/check")
async def check_invoices(
    db: AsyncSession = Depends(get_db),
    hosting_service: HostingService = Depends(get_hosting_service),
    xui_service: XuiService = Depends(get_xui_service),
    user_service: UserService = Depends(get_user_service),
) -> list[InvoiceResponse]:
    payed_invoices = await hosting_service.check_invoices(db)
    for invoice in payed_invoices:
        user = await user_service.get_by_id(db, invoice.user_id)
        if user is None:
            continue
        renewal_days = renewal_days_or_default(invoice.amount)
        await xui_service.extend_client_subscription(user.username, renewal_days)
        await xui_service.reset_client_traffic_by_email(user.username)
    return payed_invoices


@router.post("/invoices/{id}/cancel")
async def cancel_invoice(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin_service: AdminService = Depends(get_admin_service),
) -> InvoiceResponse:
    return await admin_service.cancel_invoice(db, id)


@router.get("/banner")
async def read_current_banner(
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse | None:
    return await banner_service.get_current(db)


@router.post("/banner")
async def create_banner(
    payload: CreateBannerRequest,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.create(db, payload)


@router.post("/banner/{id}")
async def update_banner(
    id: int,
    payload: UpdateBannerRequest,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.update(db, id, payload)


@router.post("/banner/{id}/activate")
async def activate_banner(
    id: int,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.activate(db, id)


@router.post("/banner/{id}/deactivate")
async def deactivate_banner(
    id: int,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.deactivate(db, id)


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


@router.post("/notifications/{id}")
async def update_notification(
    id: int,
    payload: UpdateNotificationRequest,
    db: AsyncSession = Depends(get_db),
    notification_service: NotificationService = Depends(get_notification_service),
) -> NotificationResponse:
    return await notification_service.update(db, id, payload)


@router.get("/registration-codes")
async def list_registration_codes(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    registration_service: RegistrationService = Depends(get_registration_service),
) -> PaginatedResponse[RegistrationCodeResponse]:
    items, total, page = await registration_service.list_codes(db, page=page, limit=limit)
    return build_paginated_response(items, total, page, limit)


@router.post("/registration-codes")
async def create_registration_code(
    payload: CreateRegistrationCodeRequest,
    db: AsyncSession = Depends(get_db),
    registration_service: RegistrationService = Depends(get_registration_service),
    current_user: User = Depends(get_current_user),
) -> RegistrationCodeResponse:
    return await registration_service.create_code(db, current_user, payload)


@router.post("/registration-codes/{id}/disable")
async def disable_registration_code(
    id: int,
    db: AsyncSession = Depends(get_db),
    registration_service: RegistrationService = Depends(get_registration_service),
) -> RegistrationCodeResponse:
    return await registration_service.disable_code(db, id)


@router.post("/registration-codes/{id}/extend")
async def extend_registration_code(
    id: int,
    payload: ExtendRegistrationCodeRequest,
    db: AsyncSession = Depends(get_db),
    registration_service: RegistrationService = Depends(get_registration_service),
) -> RegistrationCodeResponse:
    return await registration_service.extend_code(db, id, payload)


@router.get("/security/telegram")
async def get_telegram_bindings(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[TelegramBindingResponse]:
    return await list_bindings(db, page, limit)


@router.get("/security/challenges")
async def get_challenges(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[ChallengeResponse]:
    return await list_challenges(db, page, limit)


@router.get("/security/rate-limits")
async def get_rate_limits(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[RateLimitResponse]:
    return await list_rate_limits(db, page, limit)
