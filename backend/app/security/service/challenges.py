import hashlib
import re
import secrets
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.security.crud import challenges as challenges_crud
from backend.app.security.model.challenges import Challenge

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
        try:
            issued = await challenges_crud.upsert(
                db, action=action, subject=subject, subject_label=subject_label, code_hash=_digest(code), ttl=ttl
            )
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
    return await challenges_crud.find_for_update(db, action, _digest(codes[0]))


async def invalidate(db: AsyncSession, action: str, subject: str) -> None:
    await challenges_crud.invalidate(db, action, subject)
