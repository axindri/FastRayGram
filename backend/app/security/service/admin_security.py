from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.security.crud import admin_security as security_crud
from backend.app.security.schema.security import (
    ChallengeResponse,
    RateLimitResponse,
    TelegramBindingResponse,
)
from backend.common.pagination import PaginatedResponse, build_paginated_response


async def list_bindings(db: AsyncSession, page: int, limit: int) -> PaginatedResponse[TelegramBindingResponse]:
    rows, total, page = await security_crud.list_bindings(db, page, limit)
    return build_paginated_response([TelegramBindingResponse.model_validate(row) for row in rows], total, page, limit)


async def list_challenges(db: AsyncSession, page: int, limit: int) -> PaginatedResponse[ChallengeResponse]:
    rows, total, page = await security_crud.list_challenges(db, page, limit)
    return build_paginated_response([ChallengeResponse.model_validate(row) for row in rows], total, page, limit)


async def list_rate_limits(db: AsyncSession, page: int, limit: int) -> PaginatedResponse[RateLimitResponse]:
    rows, total, page = await security_crud.list_rate_limits(db, page, limit)
    return build_paginated_response([RateLimitResponse.model_validate(row) for row in rows], total, page, limit)
