from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from src.schemas.fields import Username


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    username: str = ""
    title: str
    body: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserNotificationsGroupResponse(BaseModel):
    user_id: int
    username: str = ""
    latest_created_at: datetime
    notifications: list[NotificationResponse]


class CreateNotificationRequest(BaseModel):
    username: Username | None = None
    all_users: bool = False
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=4000)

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
    title: str | None = Field(default=None, min_length=1, max_length=200)
    body: str | None = Field(default=None, min_length=1, max_length=4000)
