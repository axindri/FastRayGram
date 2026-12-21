from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from src.schemas.fields import Username

NOTIFICATION_TITLE_MAX_LENGTH = 80
NOTIFICATION_BODY_MAX_LENGTH = 200
NOTIFICATION_TITLE_TOO_LONG = "Title must not exceed 80 characters"
NOTIFICATION_BODY_TOO_LONG = "Notification text must not exceed 200 characters"


def _ensure_notification_lengths(data: object) -> None:
    if not isinstance(data, dict):
        return
    title = data.get("title")
    body = data.get("body")
    if isinstance(title, str) and len(title.strip()) > NOTIFICATION_TITLE_MAX_LENGTH:
        raise ValueError(NOTIFICATION_TITLE_TOO_LONG)
    if isinstance(body, str) and len(body.strip()) > NOTIFICATION_BODY_MAX_LENGTH:
        raise ValueError(NOTIFICATION_BODY_TOO_LONG)


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    username: str = ""
    title: str
    body: str
    created_at: datetime
    updated_at: datetime
    telegram_pending: bool = False
    telegram_sent_at: datetime | None = None
    telegram_failed_at: datetime | None = None
    telegram_error: str | None = None

    model_config = ConfigDict(from_attributes=True)


class UserNotificationsGroupResponse(BaseModel):
    user_id: int
    username: str = ""
    latest_created_at: datetime
    notifications: list[NotificationResponse]


class CreateNotificationRequest(BaseModel):
    username: Username | None = None
    all_users: bool = False
    title: str = Field(min_length=1, max_length=NOTIFICATION_TITLE_MAX_LENGTH)
    body: str = Field(min_length=1, max_length=NOTIFICATION_BODY_MAX_LENGTH)

    @model_validator(mode="before")
    @classmethod
    def validate_lengths(cls, data: object) -> object:
        _ensure_notification_lengths(data)
        return data

    @model_validator(mode="after")
    def validate_target(self) -> "CreateNotificationRequest":
        if self.all_users:
            return self
        if not self.username:
            raise ValueError("username is required unless all_users is true")
        return self


class CreateBroadcastNotificationsResponse(BaseModel):
    created: int


class UpdateNotificationRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=NOTIFICATION_TITLE_MAX_LENGTH)
    body: str | None = Field(default=None, min_length=1, max_length=NOTIFICATION_BODY_MAX_LENGTH)

    @model_validator(mode="before")
    @classmethod
    def validate_lengths(cls, data: object) -> object:
        _ensure_notification_lengths(data)
        return data


class NotificationSettings(BaseModel):
    telegram_enabled: bool
