from math import ceil
from typing import TypeVar

from pydantic import BaseModel
from sqlalchemy import Select, String, and_, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.challenges import Challenge
from src.models.rate_limits import RateLimit
from src.models.users import User
from src.schemas.common import PaginatedResponse, build_paginated_response
from src.schemas.security import ChallengeResponse, RateLimitResponse, TelegramBindingResponse
from src.services.telegram import TELEGRAM_LINK_ACTION

T = TypeVar("T", bound=BaseModel)


async def _page(db: AsyncSession, query: Select, schema: type[T], page: int, limit: int) -> PaginatedResponse[T]:
    total = await db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
    page = min(page, max(1, ceil(total / limit)))
    result = await db.execute(query.offset((page - 1) * limit).limit(limit))
    items = [schema.model_validate(row) for row in result.mappings()]
    return build_paginated_response(items, total, page, limit)


async def list_bindings(db: AsyncSession, page: int, limit: int) -> PaginatedResponse[TelegramBindingResponse]:
    query = (
        select(User.id.label("user_id"), User.username, User.telegram_id, User.telegram_username, User.telegram_verified_at)
        .where(User.telegram_id.is_not(None))
        .order_by(User.id)
    )
    return await _page(db, query, TelegramBindingResponse, page, limit)


async def list_challenges(db: AsyncSession, page: int, limit: int) -> PaginatedResponse[ChallengeResponse]:
    query = (
        select(
            Challenge.action, Challenge.subject, Challenge.subject_label, User.username,
            (Challenge.expires_at > func.now()).label("active"), Challenge.expires_at, Challenge.updated_at,
        )
        .outerjoin(User, and_(Challenge.action == TELEGRAM_LINK_ACTION, Challenge.subject == cast(User.telegram_id, String)))
        .order_by(Challenge.updated_at.desc(), Challenge.action, Challenge.subject)
    )
    return await _page(db, query, ChallengeResponse, page, limit)


async def list_rate_limits(db: AsyncSession, page: int, limit: int) -> PaginatedResponse[RateLimitResponse]:
    query = (
        select(
            RateLimit.user_id, User.username, RateLimit.action, RateLimit.attempts,
            RateLimit.reset_at, (RateLimit.reset_at > func.now()).label("active"),
        )
        .join(User, User.id == RateLimit.user_id)
        .order_by(RateLimit.reset_at.desc(), RateLimit.user_id, RateLimit.action)
    )
    return await _page(db, query, RateLimitResponse, page, limit)
