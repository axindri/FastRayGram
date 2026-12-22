from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.accounts.schema.registration import (
    CreateRegistrationCodeRequest,
    ExtendRegistrationCodeRequest,
    RegistrationCodeResponse,
)
from backend.app.accounts.service.registration import (
    RegistrationService,
    get_registration_service,
)
from backend.common.pagination import PaginatedResponse, build_paginated_response
from backend.core.deps import get_current_user
from backend.database.session import get_db

router = APIRouter(tags=["admin:registration"])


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
