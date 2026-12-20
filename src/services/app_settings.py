from dataclasses import dataclass

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.logger import get_logger
from src.models.app_settings import AppSetting
from src.schemas.app_settings import AppSettingsResponse, UpdateAppSettingsRequest

logger = get_logger()

APP_SETTINGS_ID = 1


@dataclass
class AppSettingsService:
    async def get(self, db: AsyncSession) -> AppSettingsResponse:
        settings_row = await self._get_or_create(db)
        return AppSettingsResponse(telegram_registration_enabled=settings_row.telegram_registration_enabled)

    async def update(self, db: AsyncSession, payload: UpdateAppSettingsRequest) -> AppSettingsResponse:
        settings_row = await self._get_or_create(db)
        settings_row.telegram_registration_enabled = payload.telegram_registration_enabled
        await db.commit()
        await db.refresh(settings_row)
        logger.debug(f"Telegram registration enabled: {settings_row.telegram_registration_enabled}")
        return AppSettingsResponse(telegram_registration_enabled=settings_row.telegram_registration_enabled)

    async def is_telegram_registration_enabled(self, db: AsyncSession) -> bool:
        settings_row = await self._get_or_create(db)
        return settings_row.telegram_registration_enabled

    async def _get_or_create(self, db: AsyncSession) -> AppSetting:
        settings_row = await db.get(AppSetting, APP_SETTINGS_ID)
        if settings_row is not None:
            return settings_row

        settings_row = AppSetting(id=APP_SETTINGS_ID, telegram_registration_enabled=True)
        db.add(settings_row)
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
            settings_row = await db.get(AppSetting, APP_SETTINGS_ID)
            if settings_row is None:
                raise
            return settings_row

        await db.refresh(settings_row)
        return settings_row


def get_app_settings_service() -> AppSettingsService:
    return AppSettingsService()
