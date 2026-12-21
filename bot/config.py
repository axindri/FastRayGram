from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class BotSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).with_name(".env"),
        env_file_encoding="utf-8",
        env_prefix="TELEGRAM__",
        extra="ignore",
    )

    bot_token: SecretStr = SecretStr("")
    bot_username: str = Field(default="", pattern=r"^([A-Za-z0-9_]{5,32})?$")
    web_app_url: str = ""
    notification_check_interval_sec: int = Field(default=60, gt=0)


class SubscriptionSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).with_name(".env"),
        env_file_encoding="utf-8",
        env_prefix="SUBSCRIPTION__",
        extra="ignore",
    )

    check_interval_sec: int = Field(default=60, gt=0)
    request_interval_sec: float = Field(default=2, gt=0)


bot_settings = BotSettings()
subscription_settings = SubscriptionSettings()
