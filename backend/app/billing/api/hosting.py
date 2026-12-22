from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.billing.schema.hosting import (
    FinancesResponse,
    HostingServersResponse,
    InvoiceResponse,
    NewInvoiceRequest,
    PaymentResponse,
)
from backend.app.billing.service.hosting import HostingService, get_hosting_service
from backend.core.deps import get_current_user, require_roles
from backend.core.enums import Role
from backend.database.session import get_db

router = APIRouter(prefix="/hosting", tags=["hosting"])


@router.get("/finances", dependencies=[Depends(require_roles(Role.SUPERUSER, Role.ADMIN))])
async def get_finances(hosting_service: HostingService = Depends(get_hosting_service)) -> FinancesResponse:
    return await hosting_service.get_finances()


@router.get("/services", dependencies=[Depends(require_roles(Role.SUPERUSER, Role.ADMIN))])
async def get_services(hosting_service: HostingService = Depends(get_hosting_service)) -> HostingServersResponse:
    return await hosting_service.get_services()


@router.get("/payments", dependencies=[Depends(require_roles(Role.SUPERUSER, Role.ADMIN))])
async def get_payments(hosting_service: HostingService = Depends(get_hosting_service)) -> list[PaymentResponse]:
    return await hosting_service.get_payments()


@router.post("/new-invoice", dependencies=[Depends(require_roles(Role.ADMIN, Role.USER))])
async def new_invoice(
    request: NewInvoiceRequest,
    db: AsyncSession = Depends(get_db),
    hosting_service: HostingService = Depends(get_hosting_service),
    user: User = Depends(get_current_user),
) -> InvoiceResponse:
    return await hosting_service.new_invoice(db, user.id, request)
