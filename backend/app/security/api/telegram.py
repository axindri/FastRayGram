from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.security.schema.telegram import TelegramLinkRequest
from backend.app.security.service.telegram import link_telegram, unlink_telegram
from backend.core.deps import require_roles
from backend.core.enums import Role
from backend.database.session import get_db

router = APIRouter(prefix="/telegram", tags=["telegram"])
profile_user = require_roles(Role.USER, Role.ADMIN)


@router.post("/link", status_code=204)
async def link(
    payload: TelegramLinkRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(profile_user),
) -> None:
    await link_telegram(db, user, payload.code)


@router.delete("/link", status_code=204)
async def unlink(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(profile_user),
) -> None:
    await unlink_telegram(db, user)
