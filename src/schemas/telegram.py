from pydantic import BaseModel, Field

from src.schemas.fields import RequiredMark, Username


class TelegramInitDataRequest(BaseModel):
    init_data: str = Field(min_length=1, max_length=8192)


class TelegramRegisterRequest(TelegramInitDataRequest):
    username: Username
    mark: RequiredMark


class TelegramSessionResponse(BaseModel):
    token: str | None = None
    needs_cabinet_link: bool = False


class TelegramLinkByIdRequest(BaseModel):
    telegram_id: int = Field(gt=0)


class TelegramLinkResponse(BaseModel):
    linked: bool
    telegram_id: int | None = None
    telegram_username: str | None = None
