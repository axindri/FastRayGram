from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Integer, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from src.models.base import Base


class Notification(Base):
    __tablename__ = "notifications"

    __table_args__ = (
        Index("ix_notifications_telegram_pending", "id", postgresql_where="telegram_link_version IS NOT NULL"),
        Index(
            "uq_notifications_subscription_reminder",
            "user_id", "subscription_expires_at", "reminder_hours",
            unique=True,
            postgresql_where="subscription_expires_at IS NOT NULL",
        ),
    )

    telegram_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    telegram_failed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    telegram_error: Mapped[str | None] = mapped_column(String)
    subscription_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reminder_hours: Mapped[int | None] = mapped_column(SmallInteger)
    telegram_link_version: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
