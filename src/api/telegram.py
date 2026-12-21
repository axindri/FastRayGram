from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.deps import require_roles
from src.core.enums import Role
from src.core.settings import settings
from src.models.users import User
from src.schemas.telegram import TelegramLinkRequest
from src.services.db import get_db
from src.services.telegram import link_telegram, unlink_telegram

router = APIRouter(prefix="/telegram", tags=["telegram"])
profile_user = require_roles(Role.USER, Role.ADMIN)


@router.post("/link", status_code=204)
async def link(
    payload: TelegramLinkRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(profile_user),
) -> None:
    if not settings.app.telegram_bot_url:
        raise HTTPException(503, "Telegram временно недоступен.")
    await link_telegram(db, user, payload.code)


@router.delete("/link", status_code=204)
async def unlink(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(profile_user),
) -> None:
    await unlink_telegram(db, user)
