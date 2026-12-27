import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta

from fastapi import Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.crud import registration as registration_crud
from backend.app.accounts.crud import users as users_crud
from backend.app.accounts.model.registration_codes import RegistrationCode
from backend.app.accounts.model.users import User
from backend.app.accounts.schema.registration import (
    CreateRegistrationCodeRequest,
    ExtendRegistrationCodeRequest,
    RegisterRequest,
    RegisterValidationResponse,
    RegistrationCodeResponse,
)
from backend.app.accounts.schema.users import CreateUserRequest
from backend.app.accounts.service.users import UserService, get_user_service
from backend.app.security.constants import TELEGRAM_LINK_ACTION
from backend.app.security.service.challenges import find_for_update
from backend.app.security.service.telegram import INVALID_CODE
from backend.core.enums import Role
from backend.core.logger import get_logger
from backend.core.settings import settings
from backend.database.clock import database_now

logger = get_logger()


@dataclass
class RegistrationService:
    user_service: UserService

    def _is_code_valid(self, registration_code: RegistrationCode) -> bool:
        return registration_code.enable and registration_code.expires_at > datetime.now()

    def _has_registration_slots(self, registration_code: RegistrationCode, registrations_count: int) -> bool:
        if registration_code.max_registrations == 0:
            return True
        return registrations_count < registration_code.max_registrations

    def _to_code_response(
        self, registration_code: RegistrationCode, registrations_count: int
    ) -> RegistrationCodeResponse:
        return RegistrationCodeResponse(
            id=registration_code.id,
            code=registration_code.code,
            expires_at=registration_code.expires_at,
            max_registrations=registration_code.max_registrations,
            registrations_count=registrations_count,
            enable=registration_code.enable,
            created_by_id=registration_code.created_by_id,
            created_at=registration_code.created_at,
            updated_at=registration_code.updated_at,
        )

    async def validate_code(self, db: AsyncSession, code: str) -> RegisterValidationResponse:
        registration_code = await registration_crud.get_code_by_value(db, code)
        if registration_code is None:
            return RegisterValidationResponse(
                valid=False,
                expires_at=None,
                registration_expiry_days=settings.app.registration_expiry_time_days,
                telegram_bot_url=settings.app.telegram_bot_url,
            )

        registrations_count = await registration_crud.count_registrations(db, registration_code.id)
        valid = self._is_code_valid(registration_code) and self._has_registration_slots(
            registration_code, registrations_count
        )
        return RegisterValidationResponse(
            valid=valid,
            expires_at=registration_code.expires_at,
            registration_expiry_days=settings.app.registration_expiry_time_days,
            telegram_bot_url=settings.app.telegram_bot_url,
        )

    async def register(self, db: AsyncSession, payload: RegisterRequest) -> str:
        registration_code = await registration_crud.get_code_by_value(db, payload.code)
        if registration_code is None:
            raise HTTPException(status_code=400, detail="Invalid or expired registration code")
        if not registration_code.enable:
            raise HTTPException(status_code=400, detail="Registration code is disabled")
        if not self._is_code_valid(registration_code):
            raise HTTPException(status_code=400, detail="Invalid or expired registration code")

        registrations_count = await registration_crud.count_registrations(db, registration_code.id)
        if not self._has_registration_slots(registration_code, registrations_count):
            raise HTTPException(status_code=400, detail="Registration limit reached for this code")

        username = payload.username

        existing_user = await self.user_service.get_by_username(db, username)
        if existing_user is not None:
            raise HTTPException(status_code=400, detail="Username already taken")

        challenge = None
        telegram_id = None
        verified_at = None
        if payload.telegram_code:
            if not settings.app.telegram_bot_url:
                raise HTTPException(status_code=503, detail="Telegram временно недоступен.")
            challenge = await find_for_update(db, TELEGRAM_LINK_ACTION, payload.telegram_code)
            verified_at = await database_now(db)
            if challenge is None or challenge.expires_at <= verified_at:
                raise HTTPException(status_code=400, detail=INVALID_CODE)
            telegram_id = int(challenge.subject)
            if await users_crud.get_by_telegram_id(db, telegram_id) is not None:
                raise HTTPException(status_code=409, detail="Этот Telegram уже привязан к другому аккаунту. Управлять привязкой можно в личном кабинете в разделе «Настройки → Telegram».")

        token = await self.user_service.create(
            db,
            CreateUserRequest(
                username=username,
                role=Role.USER,
                mark=payload.mark,
                flow=settings.app.default_flow,
                expiry_time_days=settings.app.registration_expiry_time_days,
                limit_ips=settings.app.default_limit_ips,
            ),
            registration_code_id=registration_code.id,
            commit=challenge is None,
        )

        user = await self.user_service.get_by_username(db, username)
        if user is None:
            logger.error(f"User {username} was not created after registration")
            raise HTTPException(status_code=500, detail="Failed to create user")

        if challenge is not None:
            user.telegram_id = telegram_id
            user.telegram_username = challenge.subject_label
            user.telegram_verified_at = verified_at
            await db.delete(challenge)
            await db.commit()

        logger.debug(f"User {user.id} registered with code {registration_code.code}")
        return token

    async def create_code(
        self, db: AsyncSession, admin: User, payload: CreateRegistrationCodeRequest
    ) -> RegistrationCodeResponse:
        registration_code = RegistrationCode(
            code=secrets.token_urlsafe(16),
            expires_at=datetime.now() + timedelta(days=payload.valid_days),
            max_registrations=payload.max_registrations,
            created_by_id=None if admin.id == 0 else admin.id,
        )
        db.add(registration_code)
        await db.commit()
        await db.refresh(registration_code)
        return self._to_code_response(registration_code, 0)

    async def disable_code(self, db: AsyncSession, id: int) -> RegistrationCodeResponse:
        registration_code = await registration_crud.get_code_by_id(db, id)
        if registration_code is None:
            raise HTTPException(status_code=404, detail="Registration code not found")
        if not registration_code.enable:
            raise HTTPException(status_code=400, detail="Registration code is already disabled")

        registration_code.enable = False
        await db.commit()
        await db.refresh(registration_code)
        registrations_count = await registration_crud.count_registrations(db, registration_code.id)
        return self._to_code_response(registration_code, registrations_count)

    async def extend_code(
        self, db: AsyncSession, id: int, payload: ExtendRegistrationCodeRequest
    ) -> RegistrationCodeResponse:
        registration_code = await registration_crud.get_code_by_id(db, id)
        if registration_code is None:
            raise HTTPException(status_code=404, detail="Registration code not found")

        base = max(registration_code.expires_at, datetime.now())
        registration_code.expires_at = base + timedelta(days=payload.extend_days)
        await db.commit()
        await db.refresh(registration_code)
        registrations_count = await registration_crud.count_registrations(db, registration_code.id)
        return self._to_code_response(registration_code, registrations_count)

    async def list_codes(
        self, db: AsyncSession, page: int = 1, limit: int = 20
    ) -> tuple[list[RegistrationCodeResponse], int, int]:
        codes, total, page = await registration_crud.list_codes(db, page, limit)
        counts = await registration_crud.registration_counts_by_code_ids(db, [code.id for code in codes])
        items = [self._to_code_response(code, counts.get(code.id, 0)) for code in codes]
        return items, total, page


def get_registration_service(
    user_service: UserService = Depends(get_user_service),
) -> RegistrationService:
    return RegistrationService(user_service=user_service)
