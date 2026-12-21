import hashlib
import re
import secrets
from datetime import timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.challenges import Challenge

CODE_PATTERN = re.compile(r"(?<![\w-])FRG-[0-9a-f]{32}(?![\w-])", re.IGNORECASE)


def _digest(code: str) -> bytes:
    return hashlib.sha256(code.lower().encode("ascii")).digest()


async def issue(
    db: AsyncSession,
    *,
    action: str,
    subject: str,
    subject_label: str | None,
    ttl: timedelta,
) -> str:
    for _ in range(3):
        code = f"FRG-{secrets.token_hex(16)}"
        stmt = insert(Challenge).values(
            action=action,
            subject=subject,
            subject_label=subject_label,
            code_hash=_digest(code),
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
        try:
            issued = await db.scalar(stmt.returning(Challenge.subject))
            await db.commit()
            if issued is not None:
                return code
        except IntegrityError as exc:
            await db.rollback()
            if getattr(exc.orig, "sqlstate", None) != "23505":
                raise
    raise RuntimeError("Could not allocate a unique challenge")


async def find_for_update(db: AsyncSession, action: str, message: str) -> Challenge | None:
    codes = CODE_PATTERN.findall(message)
    if len(codes) != 1:
        return None
    return await db.scalar(
        select(Challenge)
        .where(Challenge.action == action, Challenge.code_hash == _digest(codes[0]))
        .with_for_update()
    )


async def invalidate(db: AsyncSession, action: str, subject: str) -> None:
    await db.execute(delete(Challenge).where(Challenge.action == action, Challenge.subject == subject))
