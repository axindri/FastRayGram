import hashlib
import re
import secrets
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.telegram import TelegramChallenge, TelegramLinkAttempts
from src.models.users import User

CODE_TTL = timedelta(minutes=10)
ATTEMPT_WINDOW = timedelta(minutes=5)
MAX_ATTEMPTS = 10
CODE_PATTERN = re.compile(r"(?<![\w-])FRG-[0-9a-f]{32}(?![\w-])", re.IGNORECASE)
INVALID_CODE = "Код недействителен или истёк. Получите новый код у бота."


def _digest(code: str) -> bytes:
    return hashlib.sha256(code.lower().encode("ascii")).digest()


async def issue_challenge(db: AsyncSession, telegram_id: int, username: str | None) -> str:
    for _ in range(3):
        code = f"FRG-{secrets.token_hex(16)}"
        stmt = insert(TelegramChallenge).values(
            telegram_id=telegram_id,
            telegram_username=username,
            code_hash=_digest(code),
            expires_at=func.clock_timestamp() + CODE_TTL,
        )
        stmt = stmt.on_conflict_do_update(
            index_elements=[TelegramChallenge.telegram_id],
            set_={
                "telegram_username": username,
                "code_hash": stmt.excluded.code_hash,
                "expires_at": stmt.excluded.expires_at,
                "updated_at": stmt.excluded.updated_at,
            },
            where=TelegramChallenge.code_hash != stmt.excluded.code_hash,
        )
        try:
            issued = await db.scalar(stmt.returning(TelegramChallenge.telegram_id))
            await db.commit()
            if issued is not None:
                return code
        except IntegrityError as exc:
            await db.rollback()
            if getattr(exc.orig, "sqlstate", None) != "23505":
                raise
    raise RuntimeError("Could not allocate a unique Telegram challenge")


async def _lock_user(db: AsyncSession, user: User) -> User:
    # Authentication has already loaded this object. Refresh it after waiting
    # for concurrent link/unlink and token rotation transactions.
    position = user.token_position
    locked = await db.get(User, user.id, with_for_update=True, populate_existing=True)
    if locked is None or locked.token_position != position:
        raise HTTPException(401, "Invalid token")
    return locked


async def _count_attempt(db: AsyncSession, user_id: int) -> None:
    # Serialized by the user row lock, shared across API processes.
    now = await db.scalar(select(func.clock_timestamp()))
    counter = await db.get(TelegramLinkAttempts, user_id)
    if counter is None:
        counter = TelegramLinkAttempts(user_id=user_id, attempts=0, reset_at=now + ATTEMPT_WINDOW)
        db.add(counter)
    elif counter.reset_at <= now:
        counter.attempts = 0
        counter.reset_at = now + ATTEMPT_WINDOW
    if counter.attempts >= MAX_ATTEMPTS:
        raise HTTPException(429, "Слишком много попыток. Попробуйте позже.")
    counter.attempts += 1


async def link_telegram(db: AsyncSession, user: User, message: str) -> None:
    user = await _lock_user(db, user)
    if user.telegram_verified_at is not None:
        raise HTTPException(409, "Сначала отвяжите текущий Telegram.")
    await _count_attempt(db, user.id)

    codes = CODE_PATTERN.findall(message)
    challenge = None
    if len(codes) == 1:
        challenge = await db.scalar(
            select(TelegramChallenge)
            .where(TelegramChallenge.code_hash == _digest(codes[0]))
            .with_for_update()
        )
    now = await db.scalar(select(func.clock_timestamp()))
    if challenge is None or challenge.expires_at <= now:
        await db.commit()  # Persist failed attempts as well.
        raise HTTPException(400, INVALID_CODE)

    if user.telegram_id not in (None, challenge.telegram_id):
        await db.commit()
        raise HTTPException(409, "Сначала отвяжите прежний Telegram.")

    try:
        # Keep the attempt counter even if another profile owns this ID.
        async with db.begin_nested():
            user.telegram_id = challenge.telegram_id
            user.telegram_username = challenge.telegram_username
            user.telegram_verified_at = now
            await db.delete(challenge)
    except IntegrityError as exc:
        if getattr(exc.orig, "sqlstate", None) != "23505":
            raise
        await db.commit()
        raise HTTPException(409, "Telegram уже привязан к другому профилю.") from exc
    await db.commit()


async def unlink_telegram(db: AsyncSession, user: User) -> None:
    user = await _lock_user(db, user)
    if user.telegram_id is not None:
        await db.execute(delete(TelegramChallenge).where(TelegramChallenge.telegram_id == user.telegram_id))
        user.telegram_id = None
        user.telegram_username = None
        user.telegram_verified_at = None
    await db.commit()
