from datetime import datetime

from pydantic import BaseModel


class TelegramBindingResponse(BaseModel):
    user_id: int
    username: str
    telegram_id: int
    telegram_username: str | None
    telegram_verified_at: datetime | None


class ChallengeResponse(BaseModel):
    action: str
    subject: str
    subject_label: str | None
    username: str | None
    active: bool
    expires_at: datetime
    updated_at: datetime


class RateLimitResponse(BaseModel):
    user_id: int
    username: str
    action: str
    attempts: int
    reset_at: datetime
    active: bool
