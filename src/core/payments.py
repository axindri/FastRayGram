from datetime import datetime, timedelta

from src.core.settings import settings


def invoice_renewal_days(amount: int) -> int:
    """Convert paid invoice amount to subscription days (same formula as frontend)."""
    price = settings.payment.invoice_day_price
    if price <= 0:
        raise ValueError("Invoice day price must be positive")
    if amount % price != 0:
        raise ValueError(f"Amount must be a multiple of {price}")
    days = amount // price
    if days < 1:
        raise ValueError("Amount is too small for renewal")
    return days


def renewal_days_or_default(amount: int) -> int:
    try:
        return invoice_renewal_days(amount)
    except ValueError:
        return settings.app.default_expiry_time_days


def extended_subscription_expiry(current: datetime, days: int, *, now: datetime | None = None) -> datetime:
    """Add paid days on top of the remaining subscription time.

    Active subscriptions keep their current end and gain `days`.
    Expired subscriptions start counting from `now`.
    An unlimited subscription (Unix epoch) stays unlimited.
    """
    if days < 1:
        raise ValueError("Renewal days must be positive")

    moment = datetime.now() if now is None else now
    if int(current.timestamp()) == 0:
        return current

    base = current if current > moment else moment
    return base + timedelta(days=days)
