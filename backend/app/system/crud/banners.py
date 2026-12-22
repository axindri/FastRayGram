from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.system.model.banners import Banner


async def get_latest(db: AsyncSession, *, active_only: bool = False) -> Banner | None:
    query = select(Banner).order_by(Banner.updated_at.desc(), Banner.id.desc()).limit(1)
    if active_only:
        query = query.where(Banner.is_active.is_(True))
    return await db.scalar(query)


async def get_by_id(db: AsyncSession, banner_id: int) -> Banner | None:
    return await db.scalar(select(Banner).where(Banner.id == banner_id))


async def deactivate_all(db: AsyncSession, exclude_id: int | None = None) -> None:
    stmt = update(Banner).where(Banner.is_active.is_(True)).values(is_active=False)
    if exclude_id is not None:
        stmt = stmt.where(Banner.id != exclude_id)
    await db.execute(stmt)
