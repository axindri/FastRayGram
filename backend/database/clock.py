from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession


async def database_now(db: AsyncSession) -> datetime:
    return await db.scalar(select(func.clock_timestamp()))
