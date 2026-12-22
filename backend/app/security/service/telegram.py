from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.crud import users as users_crud
from backend.app.accounts.model.users import User
from backend.app.security.constants import TELEGRAM_LINK_ACTION
from backend.app.security.service.challenges import find_for_update, invalidate, issue
from backend.app.security.service.rate_limits import count_attempt
from backend.core.enums import Role
from backend.core.settings import settings
from backend.database.clock import database_now

CODE_TTL = timedelta(minutes=10)
ATTEMPT_WINDOW = timedelta(minutes=5)
MAX_ATTEMPTS = 10
INVALID_CODE = "Код недействителен или истёк. Получите новый код у бота."


async def issue_challenge(db: AsyncSession, telegram_id: int, username: str | None) -> str:
    return await issue(
        db,
        action=TELEGRAM_LINK_ACTION,
        subject=str(telegram_id),
        subject_label=username,
        ttl=CODE_TTL,
    )


async def _lock_user(db: AsyncSession, user: User) -> User:
    # Authentication has already loaded this object. Refresh it after waiting
    # for concurrent link/unlink and token rotation transactions.
    position = user.token_position
    locked = await users_crud.lock_by_id(db, user.id)
    if locked is None or locked.token_position != position:
        raise HTTPException(401, "Invalid token")
    return locked


async def link_telegram(db: AsyncSession, user: User, message: str) -> None:
    if not settings.app.telegram_bot_url:
        raise HTTPException(503, "Telegram временно недоступен.")
    user = await _lock_user(db, user)
    if user.telegram_verified_at is not None:
        raise HTTPException(409, "Сначала отвяжите текущий Telegram.")
    await count_attempt(
        db,
        user_id=user.id,
        action=TELEGRAM_LINK_ACTION,
        limit=MAX_ATTEMPTS,
        window=ATTEMPT_WINDOW,
    )

    challenge = await find_for_update(db, TELEGRAM_LINK_ACTION, message)
    now = await database_now(db)
    if challenge is None or challenge.expires_at <= now:
        await db.commit()  # Persist failed attempts as well.
        raise HTTPException(400, INVALID_CODE)

    telegram_id = int(challenge.subject)
    if user.telegram_id not in (None, telegram_id):
        await db.commit()
        raise HTTPException(409, "Сначала отвяжите прежний Telegram.")

    try:
        # Keep the attempt counter even if another profile owns this ID.
        async with db.begin_nested():
            user.telegram_id = telegram_id
            user.telegram_username = challenge.subject_label
            user.telegram_verified_at = now
            await db.delete(challenge)
    except IntegrityError as exc:
        if getattr(exc.orig, "sqlstate", None) != "23505":
            raise
        await db.commit()
        raise HTTPException(409, "Telegram уже привязан к другому профилю.") from exc
    await db.commit()


async def _clear_telegram(db: AsyncSession, user: User) -> None:
    if user.telegram_id is not None:
        await invalidate(db, TELEGRAM_LINK_ACTION, str(user.telegram_id))
        user.telegram_id = None
        user.telegram_username = None
        user.telegram_verified_at = None


async def unlink_telegram(db: AsyncSession, user: User) -> None:
    user = await _lock_user(db, user)
    await _clear_telegram(db, user)
    await db.commit()


async def admin_set_telegram(db: AsyncSession, actor: User, user_id: int, telegram_id: int | None) -> None:
    user = await users_crud.lock_by_id(db, user_id)
    if user is None:
        raise HTTPException(404, "User not found")
    if user.role == Role.SUPERUSER or (actor.role == Role.ADMIN and user.role == Role.ADMIN and actor.id != user.id):
        raise HTTPException(403, "Forbidden")

    if telegram_id is None:
        await _clear_telegram(db, user)
    else:
        if user.telegram_id not in (None, telegram_id):
            raise HTTPException(409, "Сначала отвяжите текущий Telegram.")
        if user.telegram_id == telegram_id and user.telegram_verified_at is not None:
            return
        await invalidate(db, TELEGRAM_LINK_ACTION, str(telegram_id))
        if user.telegram_id != telegram_id:
            user.telegram_username = None
        user.telegram_id = telegram_id
        user.telegram_verified_at = await database_now(db)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        if getattr(exc.orig, "sqlstate", None) != "23505":
            raise
        raise HTTPException(409, "Telegram уже привязан к другому профилю.") from exc
