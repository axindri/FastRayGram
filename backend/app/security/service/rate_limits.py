from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.security.crud import rate_limits as rate_limits_crud


async def count_attempt(
    db: AsyncSession,
    *,
    user_id: int,
    action: str,
    limit: int,
    window: timedelta,
) -> None:
    attempts = await rate_limits_crud.increment(db, user_id=user_id, action=action, limit=limit, window=window)
    if attempts is None:
        raise HTTPException(429, "Слишком много попыток. Попробуйте позже.")
