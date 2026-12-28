from enum import IntEnum

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.subscriptions.analytics import dashboard, reset_analytics
from backend.database.session import get_db

router = APIRouter(tags=["admin:analytics"])


class Period(IntEnum):
    DAY = 1
    WEEK = 7
    MONTH = 30


class ShortPeriod(IntEnum):
    TEN_MINUTES = 10
    HOUR = 60


@router.get("/analytics")
async def traffic_analytics(days: Period = Period.DAY, minutes: ShortPeriod | None = None, search: str = "", user_id: int | None = None, db: AsyncSession = Depends(get_db)) -> list[dict]:
    return [dict(row) for row in await dashboard(db, days, search.strip(), user_id, minutes=minutes)]


@router.delete("/analytics/{user_id}", status_code=204)
async def reset_user_analytics(user_id: int, db: AsyncSession = Depends(get_db)) -> None:
    if not await reset_analytics(db, user_id):
        raise HTTPException(status_code=404, detail="Пользователь не найден")
