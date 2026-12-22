from datetime import datetime, timedelta


def extended_subscription_expiry(current: datetime, days: int, *, now: datetime | None = None) -> datetime:
    if days < 1:
        raise ValueError("Renewal days must be positive")

    moment = datetime.now() if now is None else now
    if int(current.timestamp()) == 0:
        return current

    base = current if current > moment else moment
    return base + timedelta(days=days)
