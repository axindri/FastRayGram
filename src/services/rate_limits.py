from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import case, func, or_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.rate_limits import RateLimit


async def count_attempt(
    db: AsyncSession,
    *,
    user_id: int,
    action: str,
    limit: int,
    window: timedelta,
) -> None:
    now = func.clock_timestamp()
    expired = RateLimit.reset_at <= now
    stmt = insert(RateLimit).values(
        user_id=user_id,
        action=action,
        attempts=1,
        reset_at=now + window,
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=[RateLimit.user_id, RateLimit.action],
        set_={
            "attempts": case((expired, 1), else_=RateLimit.attempts + 1),
            "reset_at": case((expired, now + window), else_=RateLimit.reset_at),
            "updated_at": stmt.excluded.updated_at,
        },
        where=or_(expired, RateLimit.attempts < limit),
    )
    attempts = await db.scalar(stmt.returning(RateLimit.attempts))
    if attempts is None:
        raise HTTPException(429, "Слишком много попыток. Попробуйте позже.")
