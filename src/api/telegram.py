from typing import Annotated

from fastapi import APIRouter, Depends, Security
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.deps import get_current_user, get_optional_user, optional_security
from src.models.users import User
from src.schemas.telegram import (
    TelegramInitDataRequest,
    TelegramLinkByIdRequest,
    TelegramLinkResponse,
    TelegramRegisterRequest,
    TelegramSessionResponse,
)
from src.services.db import get_db
from src.services.telegram import TelegramAuthService, get_telegram_auth_service

router = APIRouter(prefix="/telegram", tags=["telegram"])


@router.post("/session")
async def create_telegram_session(
    payload: TelegramInitDataRequest,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Security(optional_security)] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
    telegram_service: TelegramAuthService = Depends(get_telegram_auth_service),
) -> TelegramSessionResponse:
    current_token = credentials.credentials if credentials is not None else None
    return await telegram_service.create_session(db, payload.init_data, current_user, current_token)


@router.post("/register")
async def register_telegram_user(
    payload: TelegramRegisterRequest,
    db: AsyncSession = Depends(get_db),
    telegram_service: TelegramAuthService = Depends(get_telegram_auth_service),
) -> str:
    return await telegram_service.register(db, payload)


@router.post("/link-by-id")
async def link_telegram_by_id(
    payload: TelegramLinkByIdRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    telegram_service: TelegramAuthService = Depends(get_telegram_auth_service),
) -> TelegramLinkResponse:
    return await telegram_service.link_by_id(db, current_user, payload.telegram_id)
