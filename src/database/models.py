"""Import every ORM model so the shared metadata is complete."""

from src.app.accounts.model.registration_codes import RegistrationCode
from src.app.accounts.model.users import User
from src.app.billing.model.invoices import Invoice
from src.app.notifications.model.notifications import (
    Notification,
    SubscriptionReminderDelivery,
)
from src.app.security.model.challenges import Challenge
from src.app.security.model.rate_limits import RateLimit
from src.app.system.model.banners import Banner
from src.database.base import Base

__all__ = [
    "Base",
    "User",
    "RegistrationCode",
    "Invoice",
    "Notification",
    "SubscriptionReminderDelivery",
    "Challenge",
    "RateLimit",
    "Banner",
]
