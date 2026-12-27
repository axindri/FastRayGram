from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, TypeAdapter, ValidationError, model_validator

from backend.common.fields import OptionalMark, Username
from backend.core.settings import settings

EMAIL_ADAPTER = TypeAdapter(EmailStr)


class CreateRegistrationCodeRequest(BaseModel):
    valid_days: int = Field(default=7, ge=1, le=365)
    max_registrations: int = Field(
        default=settings.app.default_registration_code_max_uses,
        ge=0,
        le=10_000,
    )


class ExtendRegistrationCodeRequest(BaseModel):
    extend_days: int = Field(ge=1, le=365)


class RegistrationCodeResponse(BaseModel):
    id: int
    code: str
    expires_at: datetime
    max_registrations: int
    registrations_count: int = 0
    enable: bool
    created_by_id: int | None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class RegisterRequest(BaseModel):
    code: str
    username: Username
    mark: OptionalMark = ""
    telegram_code: str | None = Field(default=None, min_length=1)

    @model_validator(mode="after")
    def require_contact(self) -> "RegisterRequest":
        if self.telegram_code:
            if self.mark:
                raise ValueError("Укажите только один способ связи")
            return self
        if not self.mark:
            raise ValueError("Укажите e-mail или привяжите Telegram")
        try:
            self.mark = str(EMAIL_ADAPTER.validate_python(self.mark))
        except ValidationError as exc:
            raise ValueError("Укажите корректный e-mail") from exc
        return self


class RegisterValidationResponse(BaseModel):
    valid: bool
    expires_at: datetime | None = None
    registration_expiry_days: int
    telegram_bot_url: str = ""
