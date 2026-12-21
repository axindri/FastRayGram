from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class BotSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).with_name(".env"),
        env_file_encoding="utf-8",
        env_prefix="TELEGRAM__",
        extra="ignore",
    )

    bot_token: SecretStr = SecretStr("")


bot_settings = BotSettings()
