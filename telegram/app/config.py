from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    bot_token: SecretStr = Field(validation_alias="TELEGRAM__BOT_TOKEN")
    bot_username: str = Field(validation_alias="APP__TELEGRAM_BOT_USERNAME", pattern=r"^[A-Za-z0-9_]{5,32}$")
    website_url: str = Field(validation_alias="WEBSITE_URL")
    notification_check_interval_sec: int = Field(validation_alias="TELEGRAM__NOTIFICATION_CHECK_INTERVAL_SEC", default=60, gt=0)
    subscription_check_interval_sec: int = Field(validation_alias="SUBSCRIPTION__CHECK_INTERVAL_SEC", default=60, gt=0)
    subscription_request_interval_sec: float = Field(validation_alias="SUBSCRIPTION__REQUEST_INTERVAL_SEC", default=2, gt=0)
    api_token: SecretStr = Field(validation_alias="APP__TELEGRAM_SERVICE_TOKEN")
    api_base_url: str = Field(validation_alias="API__BASE_URL")
    api_timeout_sec: float = Field(validation_alias="API__TIMEOUT_SEC", default=60, gt=0)

    @property
    def api_url(self) -> str:
        return self.api_base_url.rstrip("/") + "/api/telegram-service/"


settings = Settings()
