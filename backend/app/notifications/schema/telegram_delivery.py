from enum import StrEnum

from pydantic import BaseModel


class DeliveryError(StrEnum):
    BAD_REQUEST = "telegram_400"
    FORBIDDEN = "telegram_403"


class TelegramDelivery(BaseModel):
    id: int
    telegram_id: int
    title: str
    body: str
    reminder_hours: int | None


class DeliveryResult(BaseModel):
    error: DeliveryError | None = None
