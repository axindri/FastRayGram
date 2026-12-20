from sqlalchemy import Boolean, Integer
from sqlalchemy.orm import Mapped, mapped_column

from src.models.base import Base


class AppSetting(Base):
    __tablename__ = "app_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    telegram_registration_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
