from datetime import datetime

from pydantic import BaseModel, Field

from backend.app.billing.schema.hosting import InvoiceResponse
from backend.common.fields import OptionalMark, Username
from backend.core.enums import Role
from backend.core.settings import settings


class CreateUserRequest(BaseModel):
    username: Username
    role: Role = Field(default=Role.USER)
    mark: OptionalMark = ""
    flow: str = Field(default=settings.app.default_flow)
    limit_ips: int = Field(default=settings.app.default_limit_ips)
    total_gb: float = Field(default=0)
    enable: bool = Field(default=True)
    expiry_time_days: int = Field(default=settings.app.default_expiry_time_days)


class UserProfileResponse(BaseModel):
    id: int
    username: str
    role: Role = Field(default=Role.USER)
    invoices: list[InvoiceResponse]
    telegram_notifications_enabled: bool = True
    telegram_verified: bool = False
    telegram_id: int | None = None
    telegram_username: str | None = None


class AdminUserResponse(BaseModel):
    id: int
    username: str
    role: Role = Field(default=Role.USER)
    mark: str = Field(default="")
    registration_code: str | None = None
    telegram_id: int | None = None
    telegram_username: str | None = None
    telegram_verified_at: datetime | None = None

    class Config:
        from_attributes = True


class UserStatsResponse(BaseModel):
    total: int
    users: int
    admins: int


class UpdateUserRoleRequest(BaseModel):
    role: Role


class UpdateUserMarkRequest(BaseModel):
    mark: OptionalMark = ""


class UpdateUserRoleResponse(BaseModel):
    user: AdminUserResponse
    token: str


class UserResponse(BaseModel):
    id: int
    username: str
    role: Role = Field(default=Role.USER)

    class Config:
        from_attributes = True
