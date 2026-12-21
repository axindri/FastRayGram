from pydantic import BaseModel, ConfigDict, Field


class TelegramLinkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=512)


class AdminTelegramLinkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    telegram_id: int | None = Field(ge=1, le=9007199254740991, strict=True)
