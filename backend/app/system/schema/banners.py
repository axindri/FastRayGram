from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, model_validator

class BannerColor(StrEnum):
    DANGER = "danger"
    WARNING = "warning"
    INFO = "info"
    ACCENT = "accent"
BANNER_TITLE_MAX_LENGTH = 80
BANNER_BODY_MAX_LENGTH = 1000
BANNER_TITLE_TOO_LONG = "Title must not exceed 80 characters"
BANNER_BODY_TOO_LONG = "Banner text must not exceed 1000 characters"


def _ensure_banner_lengths(data: object) -> None:
    if not isinstance(data, dict):
        return
    title = data.get("title")
    body = data.get("body")
    if isinstance(title, str) and len(title.strip()) > BANNER_TITLE_MAX_LENGTH:
        raise ValueError(BANNER_TITLE_TOO_LONG)
    if isinstance(body, str) and len(body.strip()) > BANNER_BODY_MAX_LENGTH:
        raise ValueError(BANNER_BODY_TOO_LONG)


class BannerResponse(BaseModel):
    id: int
    title: str
    body: str
    color: BannerColor
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminBannerResponse(BannerResponse):
    is_active: bool


class CreateBannerRequest(BaseModel):
    title: str = Field(min_length=1, max_length=BANNER_TITLE_MAX_LENGTH)
    body: str = Field(min_length=1, max_length=BANNER_BODY_MAX_LENGTH)
    color: BannerColor
    is_active: bool = True

    @model_validator(mode="before")
    @classmethod
    def validate_lengths(cls, data: object) -> object:
        _ensure_banner_lengths(data)
        return data


class UpdateBannerRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=BANNER_TITLE_MAX_LENGTH)
    body: str | None = Field(default=None, min_length=1, max_length=BANNER_BODY_MAX_LENGTH)
    color: BannerColor | None = None
    is_active: bool | None = None

    @model_validator(mode="before")
    @classmethod
    def validate_lengths(cls, data: object) -> object:
        _ensure_banner_lengths(data)
        return data
