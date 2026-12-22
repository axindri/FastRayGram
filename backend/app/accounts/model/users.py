from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Integer, String, true
from sqlalchemy.orm import Mapped, mapped_column

from backend.core.enums import Role
from backend.database.base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String, unique=True, index=True)
    role: Mapped[str] = mapped_column(String, default=Role.USER)
    token_position: Mapped[int] = mapped_column(Integer, default=0)
    mark: Mapped[str] = mapped_column(String, default="")
    registration_code_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("registration_codes.id", ondelete="SET NULL"), nullable=True
    )
    telegram_notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    telegram_id: Mapped[int | None] = mapped_column(BigInteger, unique=True, nullable=True, index=True)
    telegram_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    telegram_username: Mapped[str | None] = mapped_column(String, nullable=True)
