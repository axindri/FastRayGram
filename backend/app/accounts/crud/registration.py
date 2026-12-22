from math import ceil

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.registration_codes import RegistrationCode
from backend.app.accounts.model.users import User


async def count_registrations(db: AsyncSession, code_id: int) -> int:
    result = await db.execute(select(func.count()).select_from(User).where(User.registration_code_id == code_id))
    return result.scalar_one()


async def registration_counts_by_code_ids(db: AsyncSession, code_ids: list[int]) -> dict[int, int]:
    if not code_ids:
        return {}

    result = await db.execute(
        select(User.registration_code_id, func.count())
        .where(User.registration_code_id.in_(code_ids))
        .group_by(User.registration_code_id)
    )
    return {code_id: count for code_id, count in result.all()}


async def get_code_by_value(db: AsyncSession, code: str) -> RegistrationCode | None:
    result = await db.execute(select(RegistrationCode).where(RegistrationCode.code == code))
    return result.scalar_one_or_none()


async def get_code_by_id(db: AsyncSession, id: int) -> RegistrationCode | None:
    result = await db.execute(select(RegistrationCode).where(RegistrationCode.id == id))
    return result.scalar_one_or_none()


async def list_codes(db: AsyncSession, page: int, limit: int) -> tuple[list[RegistrationCode], int, int]:
    total_result = await db.execute(select(func.count()).select_from(RegistrationCode))
    total = total_result.scalar_one()
    pages = max(1, ceil(total / limit)) if total else 1
    page = min(max(page, 1), pages)
    offset = (page - 1) * limit

    result = await db.execute(
        select(RegistrationCode).order_by(RegistrationCode.created_at.desc()).offset(offset).limit(limit)
    )
    codes = list(result.scalars().all())
    return codes, total, page
