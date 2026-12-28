from enum import IntEnum

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.subscriptions.analytics import dashboard
from backend.database.session import get_db

router = APIRouter(tags=["admin:analytics"])


class Period(IntEnum):
    DAY = 1
    WEEK = 7
    MONTH = 30


@router.get("/analytics")
async def traffic_analytics(days: Period = Period.DAY, search: str = "", db: AsyncSession = Depends(get_db)) -> list[dict]:
    return [dict(row) for row in await dashboard(db, days, search.strip())]
