from pydantic import BaseModel, Field


class ChallengeRequest(BaseModel):
    telegram_id: int = Field(gt=0, le=9223372036854775807)
    username: str | None = Field(default=None, max_length=64)


class ChallengeResponse(BaseModel):
    code: str
    ttl_seconds: int
