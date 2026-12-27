from typing import Literal
from math import ceil

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.registration_codes import RegistrationCode
from backend.app.accounts.model.users import User
from backend.core.enums import Role


async def get_by_id(db: AsyncSession, id: int) -> User | None:
    result = await db.execute(select(User).where(User.id == id))
    return result.scalar_one_or_none()


async def get_by_username(db: AsyncSession, username: str) -> User | None:
    result = await db.execute(select(User).where(User.username == username))
    return result.scalar_one_or_none()


async def get_by_telegram_id(db: AsyncSession, telegram_id: int) -> User | None:
    result = await db.execute(select(User).where(User.telegram_id == telegram_id))
    return result.scalar_one_or_none()


async def lock_verified_telegram_user(db: AsyncSession, telegram_id: int) -> User | None:
    return await db.scalar(
        select(User).where(User.telegram_id == telegram_id, User.telegram_verified_at.is_not(None)).with_for_update()
    )


async def registration_codes_by_ids(db: AsyncSession, code_ids: list[int]) -> dict[int, str]:
    if not code_ids:
        return {}

    result = await db.execute(
        select(RegistrationCode.id, RegistrationCode.code).where(RegistrationCode.id.in_(code_ids))
    )
    return {code_id: code for code_id, code in result.all()}


async def list_users(
    db: AsyncSession,
    page: int = 1,
    limit: int = 20,
    search: str | None = None,
    user_id: int | None = None,
    role: Role | None = None,
    include_id: bool = False,
    sort: Literal["id", "created_at"] = "id",
) -> tuple[list[User], int, int]:
    filters = []
    if search:
        query = search.strip()
        name_match = User.username.ilike(f"%{query}%")
        if include_id and query.isascii() and query.isdecimal() and 0 < int(query) <= 2147483647:
            filters.append(or_(name_match, User.id == int(query)))
        else:
            filters.append(name_match)
    if user_id is not None:
        filters.append(User.id == user_id)
    if role is not None:
        filters.append(User.role == role)

    total_query = select(func.count()).select_from(User)
    if filters:
        total_query = total_query.where(*filters)
    total_result = await db.execute(total_query)
    total = total_result.scalar_one()
    pages = max(1, ceil(total / limit)) if total else 1
    page = min(max(page, 1), pages)
    offset = (page - 1) * limit
    users_query = select(User).order_by(User.id.asc()).offset(offset).limit(limit)
    if filters:
        users_query = users_query.where(*filters)
    result = await db.execute(users_query)
    users = list(result.scalars().all())
    return users, total, page


async def get_role_counts(db: AsyncSession) -> dict[str, int]:
    result = await db.execute(select(User.role, func.count()).group_by(User.role))
    counts = {role: count for role, count in result.all()}
    return counts


async def lock_by_id(db: AsyncSession, user_id: int) -> User | None:
    return await db.get(User, user_id, with_for_update=True, populate_existing=True)


async def lock_by_username(db: AsyncSession, username: str) -> User | None:
    query = select(User).where(User.username == username).with_for_update().execution_options(populate_existing=True)
    return await db.scalar(query)


async def list_for_update(db: AsyncSession) -> list[User]:
    query = select(User).order_by(User.id).with_for_update().execution_options(populate_existing=True)
    return list((await db.scalars(query)).all())


async def list_subscription_users(db: AsyncSession) -> list[tuple[int, str]]:
    result = await db.execute(select(User.id, User.username).order_by(User.id))
    return [(user_id, username) for user_id, username in result.all()]
