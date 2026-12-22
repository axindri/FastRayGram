from datetime import timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.security.model.challenges import Challenge


async def upsert(
    db: AsyncSession, *, action: str, subject: str, subject_label: str | None, code_hash: bytes, ttl: timedelta
) -> str | None:
    stmt = insert(Challenge).values(
        action=action,
        subject=subject,
        subject_label=subject_label,
        code_hash=code_hash,
        expires_at=func.clock_timestamp() + ttl,
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=[Challenge.action, Challenge.subject],
        set_={
            "subject_label": stmt.excluded.subject_label,
            "code_hash": stmt.excluded.code_hash,
            "expires_at": stmt.excluded.expires_at,
            "updated_at": stmt.excluded.updated_at,
        },
        where=Challenge.code_hash != stmt.excluded.code_hash,
    )
    return await db.scalar(stmt.returning(Challenge.subject))


async def find_for_update(db: AsyncSession, action: str, code_hash: bytes) -> Challenge | None:
    return await db.scalar(
        select(Challenge).where(Challenge.action == action, Challenge.code_hash == code_hash).with_for_update()
    )


async def invalidate(db: AsyncSession, action: str, subject: str) -> None:
    await db.execute(delete(Challenge).where(Challenge.action == action, Challenge.subject == subject))


async def delete_expired(db: AsyncSession) -> None:
    await db.execute(delete(Challenge).where(Challenge.expires_at <= func.now()))
