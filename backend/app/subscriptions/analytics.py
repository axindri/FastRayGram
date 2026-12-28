import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy import BigInteger, DateTime, Float, ForeignKey, delete, select, text
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.accounts.model.users import User
from backend.database.base import Base


class TrafficInterval(Base):
    __tablename__ = "traffic_intervals"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    ended: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True, index=True)
    seconds: Mapped[float] = mapped_column(Float)
    transferred: Mapped[int] = mapped_column(BigInteger)


async def collect():
    from backend.app.subscriptions.service.xui import get_xui_service
    from backend.database.session import SessionLocal
    from backend.core.logger import logger

    xui = await get_xui_service()
    previous = {}
    while True:
        try:
            async with SessionLocal.begin() as db:
                users = (await db.execute(select(User.id, User.username).order_by(User.id))).all()
                await db.execute(delete(TrafficInterval).where(TrafficInterval.ended < datetime.now(UTC) - timedelta(days=31)))
            previous = {uid: previous[uid] for uid, _ in users if uid in previous}
            for uid, username in users:
                try:
                    client = await xui.get_client_by_email(username)
                    now = datetime.now(UTC)
                    last = previous.pop(uid, None)
                    if client:
                        previous[uid] = (now, client.used_traffic, client.uuid)
                        if last and last[2] == client.uuid:
                            delta = client.used_traffic - last[1]
                            seconds = (now - last[0]).total_seconds()
                            if delta >= 0 and seconds > 0:
                                async with SessionLocal.begin() as db:
                                    db.add(TrafficInterval(user_id=uid, ended=now, seconds=seconds, transferred=delta))
                except Exception as exc:
                    previous.pop(uid, None)
                    logger.warning("Traffic collection failed for user %s (%s)", uid, type(exc).__name__)
                await asyncio.sleep(10)
            if users:
                continue
        except Exception as exc:
            logger.warning("Analytics scan failed (%s)", type(exc).__name__)
        await asyncio.sleep(10)


async def dashboard(db, days: int, search: str):
    cutoff = datetime.now(UTC) - timedelta(days=days)
    query = text("""
        WITH samples AS (
            SELECT user_id, transferred * 8.0 / seconds AS bps,
                   least(seconds, extract(epoch from ended - cast(:cutoff as timestamptz))) AS duration
            FROM traffic_intervals WHERE ended > :cutoff AND seconds > 0
        )
        SELECT u.id, u.username, sum(bps * duration) / nullif(sum(duration), 0) AS average,
               max(bps) AS peak
        FROM users u LEFT JOIN samples s ON s.user_id = u.id
        WHERE strpos(lower(u.username),lower(:search)) > 0 OR cast(u.id as text) = :search
        GROUP BY u.id, u.username ORDER BY average DESC NULLS LAST, u.id
    """)
    return (await db.execute(query, {"cutoff": cutoff, "search": search})).mappings().all()


