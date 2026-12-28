import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy import BigInteger, DateTime, Float, ForeignKey, delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.accounts.model.users import User
from backend.database.base import Base
from backend.database.clock import database_now


class TrafficInterval(Base):
    __tablename__ = "traffic_intervals"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    ended: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True, index=True)
    seconds: Mapped[float] = mapped_column(Float)
    transferred: Mapped[int] = mapped_column(BigInteger)


async def reset_analytics(db: AsyncSession, user_id: int) -> bool:
    if await db.get(User, user_id) is None:
        return False
    await db.execute(text("LOCK TABLE traffic_intervals IN SHARE ROW EXCLUSIVE MODE"))
    await db.execute(delete(TrafficInterval).where(TrafficInterval.user_id == user_id))
    db.add(TrafficInterval(user_id=user_id, ended=await database_now(db), seconds=0, transferred=0))
    await db.commit()
    return True


async def collect():
    from backend.app.subscriptions.service.xui import get_xui_service
    from backend.database.session import SessionLocal
    from backend.core.logger import logger

    xui = await get_xui_service()
    previous = {}
    previous_start = None
    while True:
        try:
            async with SessionLocal() as db:
                started = await database_now(db)
            snapshot = await xui.traffic_snapshot()
            now = datetime.now(UTC)
            current = {}
            async with SessionLocal.begin() as db:
                await db.execute(text("LOCK TABLE traffic_intervals IN ROW EXCLUSIVE MODE"))
                reset_users = set()
                if previous_start is not None:
                    reset_users.update(await db.scalars(select(TrafficInterval.user_id).where(
                        TrafficInterval.seconds == 0, TrafficInterval.ended >= previous_start
                    )))
                users = (await db.execute(select(User.id, User.username))).all()
                for uid, username in users:
                    if username not in snapshot:
                        continue
                    identity, up, down = snapshot[username]
                    current[uid] = (now, identity, up, down)
                    last = previous.get(uid)
                    if uid in reset_users or last is None or identity != last[1] or up < last[2] or down < last[3]:
                        continue
                    seconds = (now - last[0]).total_seconds()
                    if seconds > 0:
                        db.add(TrafficInterval(user_id=uid, ended=now, seconds=seconds,
                                               transferred=up-last[2]+down-last[3]))
                await db.execute(delete(TrafficInterval).where(TrafficInterval.ended < now - timedelta(days=31)))
            previous = current
            previous_start = started
        except Exception as exc:
            previous.clear()
            logger.warning("Analytics scan failed (%s)", type(exc).__name__)
        await asyncio.sleep(30)


async def dashboard(db, days: int, search: str, user_id: int | None = None):
    cutoff = datetime.now(UTC) - timedelta(days=days)
    query = text("""
        WITH samples AS (
            SELECT user_id, transferred * 8.0 / seconds AS bps,
                   least(seconds, extract(epoch from ended - cast(:cutoff as timestamptz))) AS duration
            FROM traffic_intervals WHERE ended > :cutoff AND seconds > 0
        )
        SELECT u.id, u.username, sum(bps * duration) / nullif(sum(duration), 0) AS average,
               max(bps) AS peak, sum(bps * duration) / 8 AS bytes
        FROM users u LEFT JOIN samples s ON s.user_id = u.id
        WHERE (cast(:uid as integer) IS NULL OR u.id = :uid) AND (strpos(lower(u.username),lower(:search)) > 0 OR cast(u.id as text) = :search)
        GROUP BY u.id, u.username HAVING count(s.user_id) > 0 OR cast(:uid as integer) IS NOT NULL
        ORDER BY bytes DESC NULLS LAST, u.id LIMIT 10
    """)
    return (await db.execute(query, {"cutoff": cutoff, "search": search, "uid": user_id})).mappings().all()


