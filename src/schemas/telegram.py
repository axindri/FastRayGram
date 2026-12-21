from pydantic import BaseModel, ConfigDict, Field


class TelegramLinkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=512)
