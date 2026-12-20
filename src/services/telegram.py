import hashlib
import hmac
import json
import re
import time
from dataclasses import dataclass
from urllib.parse import parse_qsl

from fastapi import Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.enums import Role
from src.core.logger import get_logger
from src.core.settings import settings
from src.schemas.fields import USERNAME_MAX_LENGTH
from src.schemas.telegram import TelegramLinkResponse, TelegramRegisterRequest, TelegramSessionResponse
from src.schemas.users import CreateUserRequest
from src.models.users import User
from src.services.app_settings import AppSettingsService, get_app_settings_service
from src.services.users import UserService, get_user_service

logger = get_logger()


@dataclass(frozen=True)
class TelegramIdentity:
    telegram_id: int
    telegram_username: str | None
    telegram_first_name: str | None


TELEGRAM_REGISTRATION_DISABLED = "Регистрация через Telegram отключена"


@dataclass
class TelegramAuthService:
    user_service: UserService
    app_settings_service: AppSettingsService

    def verify_init_data(self, init_data: str) -> TelegramIdentity:
        bot_token = settings.telegram.bot_token.strip()
        if not bot_token:
            raise HTTPException(status_code=503, detail="Telegram auth is not configured")

        parsed = dict(parse_qsl(init_data, keep_blank_values=True))
        received_hash = parsed.pop("hash", "")
        if not received_hash:
            raise HTTPException(status_code=401, detail="Invalid Telegram initData")

        data_check_string = "\n".join(f"{key}={value}" for key, value in sorted(parsed.items()))
        secret_key = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
        calculated_hash = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
        if len(calculated_hash) != len(received_hash) or not hmac.compare_digest(calculated_hash, received_hash):
            raise HTTPException(status_code=401, detail="Invalid Telegram initData")

        try:
            auth_date = int(parsed.get("auth_date", "0"))
        except ValueError as exc:
            raise HTTPException(status_code=401, detail="Invalid Telegram initData") from exc

        max_age = settings.telegram.init_data_max_age_seconds
        if auth_date <= 0 or time.time() - auth_date > max_age:
            raise HTTPException(status_code=401, detail="Telegram initData expired")

        user_raw = parsed.get("user")
        if not user_raw:
            raise HTTPException(status_code=401, detail="Telegram user is missing")

        try:
            user_data = json.loads(user_raw)
            telegram_id = int(user_data["id"])
        except (KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
            raise HTTPException(status_code=401, detail="Invalid Telegram initData") from exc

        username = user_data.get("username")
        telegram_username = username.strip() if isinstance(username, str) and username.strip() else None
        first_name = user_data.get("first_name")
        telegram_first_name = first_name.strip() if isinstance(first_name, str) and first_name.strip() else None
        return TelegramIdentity(
            telegram_id=telegram_id,
            telegram_username=telegram_username,
            telegram_first_name=telegram_first_name,
        )

    async def create_session(
        self,
        db: AsyncSession,
        init_data: str,
        current_user: User | None,
        current_token: str | None,
    ) -> TelegramSessionResponse:
        identity = self.verify_init_data(init_data)
        linked_user = await self.user_service.get_by_telegram_id(db, identity.telegram_id)

        if current_user is not None and current_user.role == Role.SUPERUSER:
            current_user = None
            current_token = None

        if linked_user is not None:
            if current_user is not None and current_user.id != linked_user.id:
                raise HTTPException(status_code=409, detail="Telegram account is already linked to another user")

            if (
                current_user is not None
                and current_token
                and current_user.id == linked_user.id
            ):
                await self._refresh_linked_profile(db, linked_user, identity)
                return TelegramSessionResponse(token=current_token)

            token = await self.user_service.issue_current_token(linked_user)
            await self._refresh_linked_profile(db, linked_user, identity)
            logger.debug(f"Reissued JWT for Telegram user {linked_user.id}")
            return TelegramSessionResponse(token=token)

        await self._ensure_telegram_registration_enabled(db)
        token = await self._create_from_telegram(db, identity)
        return TelegramSessionResponse(token=token)

    async def register(self, db: AsyncSession, payload: TelegramRegisterRequest) -> str:
        await self._ensure_telegram_registration_enabled(db)
        identity = self.verify_init_data(payload.init_data)
        existing = await self.user_service.get_by_telegram_id(db, identity.telegram_id)
        if existing is not None:
            raise HTTPException(status_code=409, detail="Telegram account is already registered")

        username_taken = await self.user_service.get_by_username(db, payload.username)
        if username_taken is not None:
            raise HTTPException(status_code=400, detail="Username already taken")

        token = await self.user_service.create(
            db,
            CreateUserRequest(
                username=payload.username,
                role=Role.USER,
                mark=payload.mark,
                flow=settings.app.default_flow,
                expiry_time_days=settings.app.registration_expiry_time_days,
                limit_ips=settings.app.default_limit_ips,
            ),
            telegram_id=identity.telegram_id,
            telegram_username=identity.telegram_username,
        )
        logger.debug(f"Registered Telegram user {identity.telegram_id} as {payload.username}")
        return token

    async def link_by_id(self, db: AsyncSession, user: User, telegram_id: int) -> TelegramLinkResponse:
        if user.role == Role.SUPERUSER:
            raise HTTPException(status_code=400, detail="Superuser cannot link Telegram")

        if user.telegram_id is not None and user.telegram_id != telegram_id:
            raise HTTPException(status_code=409, detail="Current account is already linked to another Telegram")

        linked_user = await self.user_service.get_by_telegram_id(db, telegram_id)
        if linked_user is not None and linked_user.id != user.id:
            raise HTTPException(status_code=409, detail="Telegram account is already linked to another user")

        if user.telegram_id == telegram_id:
            return TelegramLinkResponse(
                linked=True,
                telegram_id=user.telegram_id,
                telegram_username=user.telegram_username,
            )

        # Manual bind has no verified Telegram profile, so username stays empty.
        user.telegram_id = telegram_id
        user.telegram_username = None
        try:
            await db.commit()
        except IntegrityError as exc:
            await db.rollback()
            raise HTTPException(status_code=409, detail="Telegram account is already linked to another user") from exc

        logger.debug(f"Linked Telegram {telegram_id} to user {user.id} by id")
        return TelegramLinkResponse(linked=True, telegram_id=telegram_id, telegram_username=None)

    async def _ensure_telegram_registration_enabled(self, db: AsyncSession) -> None:
        if await self.app_settings_service.is_telegram_registration_enabled(db):
            return
        raise HTTPException(status_code=403, detail=TELEGRAM_REGISTRATION_DISABLED)

    async def _create_from_telegram(self, db: AsyncSession, identity: TelegramIdentity) -> str:
        username = await self._allocate_username(db, identity)
        existing_user = await self.user_service.get_by_username(db, username)
        if existing_user is not None:
            raise HTTPException(status_code=400, detail="Username already taken")

        mark = (identity.telegram_username or identity.telegram_first_name or username)[:64]
        try:
            # Same create path as RegistrationService.register: UserService.create writes DB and XUI together.
            token = await self.user_service.create(
                db,
                CreateUserRequest(
                    username=username,
                    role=Role.USER,
                    mark=mark,
                    flow=settings.app.default_flow,
                    expiry_time_days=settings.app.registration_expiry_time_days,
                    limit_ips=settings.app.default_limit_ips,
                ),
                telegram_id=identity.telegram_id,
                telegram_username=identity.telegram_username,
            )
        except IntegrityError:
            await db.rollback()
            existing = await self.user_service.get_by_telegram_id(db, identity.telegram_id)
            if existing is None:
                raise HTTPException(status_code=409, detail="Telegram account is already registered")
            await self._refresh_linked_profile(db, existing, identity)
            return await self.user_service.issue_current_token(existing)

        user = await self.user_service.get_by_username(db, username)
        if user is None:
            logger.error(f"User {username} was not created after Telegram registration")
            raise HTTPException(status_code=500, detail="Failed to create user")

        logger.debug(f"Created Telegram user {identity.telegram_id} as {username}")
        return token

    async def _allocate_username(self, db: AsyncSession, identity: TelegramIdentity) -> str:
        base = self._username_from_telegram(identity)
        candidate = base
        suffix = 0
        while await self.user_service.get_by_username(db, candidate) is not None:
            suffix += 1
            suffix_text = str(identity.telegram_id if suffix == 1 else suffix)
            candidate = f"{base[: USERNAME_MAX_LENGTH - len(suffix_text)]}{suffix_text}"
        return candidate

    def _username_from_telegram(self, identity: TelegramIdentity) -> str:
        # Cabinet username allows only English letters and digits.
        for raw in (identity.telegram_username, identity.telegram_first_name):
            if not raw:
                continue
            cleaned = re.sub(r"[^a-zA-Z0-9]", "", raw)[:USERNAME_MAX_LENGTH]
            if cleaned:
                return cleaned
        return f"tg{identity.telegram_id}"[:USERNAME_MAX_LENGTH]

    async def _refresh_linked_profile(self, db: AsyncSession, user: User, identity: TelegramIdentity) -> None:
        changed = False
        previous_telegram_username = user.telegram_username or ""
        if user.telegram_username != identity.telegram_username:
            user.telegram_username = identity.telegram_username
            changed = True

        # Keep cabinet username stable: it is the XUI client email.
        expected_mark = identity.telegram_username or identity.telegram_first_name
        if expected_mark and user.mark != expected_mark[:64]:
            # Refresh contact mark only when it still looks Telegram-derived.
            if user.mark in {"", previous_telegram_username, identity.telegram_first_name or ""}:
                user.mark = expected_mark[:64]
                changed = True

        if changed:
            await db.commit()


def get_telegram_auth_service(
    user_service: UserService = Depends(get_user_service),
    app_settings_service: AppSettingsService = Depends(get_app_settings_service),
) -> TelegramAuthService:
    return TelegramAuthService(user_service=user_service, app_settings_service=app_settings_service)
