from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.security.schema.security import (
    ChallengeResponse,
    RateLimitResponse,
    TelegramBindingResponse,
)
from backend.app.security.service.admin_security import (
    list_bindings,
    list_challenges,
    list_rate_limits,
)
from backend.common.pagination import PaginatedResponse
from backend.database.session import get_db

router = APIRouter(tags=["admin:security"])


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
