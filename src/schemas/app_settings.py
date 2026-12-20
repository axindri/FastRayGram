from pydantic import BaseModel


class AppSettingsResponse(BaseModel):
    telegram_registration_enabled: bool


class UpdateAppSettingsRequest(BaseModel):
    telegram_registration_enabled: bool
