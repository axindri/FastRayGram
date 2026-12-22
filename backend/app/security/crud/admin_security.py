from math import ceil

from sqlalchemy import Select, String, and_, cast, func, select
from sqlalchemy.engine import RowMapping
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.security.constants import TELEGRAM_LINK_ACTION
from backend.app.security.model.challenges import Challenge
from backend.app.security.model.rate_limits import RateLimit


async def _page(db: AsyncSession, query: Select, page: int, limit: int) -> tuple[list[RowMapping], int, int]:
    total = await db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
    page = min(page, max(1, ceil(total / limit)))
    result = await db.execute(query.offset((page - 1) * limit).limit(limit))
    return list(result.mappings()), total, page


async def list_bindings(db: AsyncSession, page: int, limit: int) -> tuple[list[RowMapping], int, int]:
    query = (
        select(
            User.id.label("user_id"), User.username, User.telegram_id, User.telegram_username, User.telegram_verified_at
        )
        .where(User.telegram_id.is_not(None))
        .order_by(User.id)
    )
    return await _page(db, query, page, limit)


async def list_challenges(db: AsyncSession, page: int, limit: int) -> tuple[list[RowMapping], int, int]:
    query = (
        select(
            Challenge.action,
            Challenge.subject,
            Challenge.subject_label,
            User.username,
            (Challenge.expires_at > func.now()).label("active"),
            Challenge.expires_at,
            Challenge.updated_at,
        )
        .outerjoin(
            User, and_(Challenge.action == TELEGRAM_LINK_ACTION, Challenge.subject == cast(User.telegram_id, String))
        )
        .order_by(Challenge.updated_at.desc(), Challenge.action, Challenge.subject)
    )
    return await _page(db, query, page, limit)


async def list_rate_limits(db: AsyncSession, page: int, limit: int) -> tuple[list[RowMapping], int, int]:
    query = (
        select(
            RateLimit.user_id,
            User.username,
            RateLimit.action,
            RateLimit.attempts,
            RateLimit.reset_at,
            (RateLimit.reset_at > func.now()).label("active"),
        )
        .join(User, User.id == RateLimit.user_id)
        .order_by(RateLimit.reset_at.desc(), RateLimit.user_id, RateLimit.action)
    )
    return await _page(db, query, page, limit)
