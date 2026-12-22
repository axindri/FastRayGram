from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.service.users import UserService, get_user_service
from backend.app.billing.schema.hosting import InvoiceResponse
from backend.app.billing.schema.invoices import AdminInvoiceResponse
from backend.app.billing.service.hosting import HostingService, get_hosting_service
from backend.app.billing.service.invoices import InvoiceService, get_invoice_service
from backend.app.billing.service.payment_processing import check_and_apply_payments
from backend.app.subscriptions.service.xui import XuiService, get_xui_service
from backend.common.fields import USERNAME_MAX_LENGTH
from backend.common.pagination import PaginatedResponse, build_paginated_response
from backend.core.enums import InvoiceStatus
from backend.database.session import get_db

router = APIRouter(tags=["admin:invoices"])


@router.get("/invoices")
async def list_invoices(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    user_id: int | None = Query(default=None, ge=1),
    invoice_id: int | None = Query(default=None, ge=1),
    id: int | None = Query(default=None, ge=1),
    username: str | None = Query(default=None, max_length=USERNAME_MAX_LENGTH),
    search: str | None = Query(default=None, max_length=USERNAME_MAX_LENGTH),
    status: InvoiceStatus | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    invoice_service: InvoiceService = Depends(get_invoice_service),
) -> PaginatedResponse[AdminInvoiceResponse]:
    items, total, page = await invoice_service.get_invoices(
        db,
        page=page,
        limit=limit,
        user_id=user_id,
        invoice_id=invoice_id,
        invoice_db_id=id,
        username=username,
        search=search,
        status=status,
    )
    return build_paginated_response(items, total, page, limit)


@router.get("/invoices/check")
async def check_invoices(
    db: AsyncSession = Depends(get_db),
    hosting_service: HostingService = Depends(get_hosting_service),
    xui_service: XuiService = Depends(get_xui_service),
    user_service: UserService = Depends(get_user_service),
) -> list[InvoiceResponse]:
    return await check_and_apply_payments(db, hosting_service, xui_service, user_service)


@router.post("/invoices/{id}/cancel")
async def cancel_invoice(
    id: int,
    db: AsyncSession = Depends(get_db),
    invoice_service: InvoiceService = Depends(get_invoice_service),
) -> InvoiceResponse:
    return await invoice_service.cancel_invoice(db, id)
