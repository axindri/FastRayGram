from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Integer, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from backend.database.base import Base


class Notification(Base):
    __tablename__ = "notifications"

    __table_args__ = (
        Index("ix_notifications_telegram_pending", "id", postgresql_where="telegram_link_version IS NOT NULL"),
    )

    telegram_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    telegram_failed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    telegram_error: Mapped[str | None] = mapped_column(String)
    telegram_link_version: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)


class SubscriptionReminderDelivery(Base):
    """Successful delivery marker for one reminder of one subscription expiry."""

    __tablename__ = "subscription_reminder_deliveries"

    __table_args__ = (
        Index(
            "uq_subscription_reminder_notification",
            "notification_id",
            unique=True,
            postgresql_where="notification_id IS NOT NULL",
        ),
    )

    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    subscription_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    reminder_hours: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    notification_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("notifications.id", ondelete="CASCADE"), nullable=True
    )
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
