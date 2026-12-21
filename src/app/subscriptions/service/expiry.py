from datetime import datetime, timedelta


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
