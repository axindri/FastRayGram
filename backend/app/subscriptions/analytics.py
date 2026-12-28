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
    downloaded: Mapped[int | None] = mapped_column(BigInteger)


class TrafficHour(Base):
    __tablename__ = "traffic_hours"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    hour: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True, index=True)
    seconds: Mapped[float] = mapped_column(Float)
    transferred: Mapped[int] = mapped_column(BigInteger)
    downloaded: Mapped[int | None] = mapped_column(BigInteger)
    unknown: Mapped[int] = mapped_column(BigInteger)
    peak: Mapped[float] = mapped_column(Float)


async def compact_traffic(db: AsyncSession, now: datetime) -> None:
    cutoff = now.replace(minute=0, second=0, microsecond=0) - timedelta(hours=1)
    expiry = now - timedelta(days=31)
    await db.execute(delete(TrafficHour).where(TrafficHour.hour < expiry))
    await db.execute(delete(TrafficInterval).where(TrafficInterval.ended < expiry))
    await db.execute(text("""
        WITH oldest AS (
            SELECT date_trunc('hour', min(ended), 'UTC') AS start_at
            FROM traffic_intervals WHERE ended < :cutoff
        ), moved AS (
            DELETE FROM traffic_intervals USING oldest
            WHERE ended >= start_at AND ended < start_at + interval '1 hour'
            RETURNING user_id, start_at, seconds, transferred, downloaded
        )
        INSERT INTO traffic_hours
            (user_id, hour, seconds, transferred, downloaded, unknown, peak, created_at, updated_at)
        SELECT user_id, start_at, sum(seconds), sum(transferred), sum(downloaded),
               coalesce(sum(transferred) FILTER (WHERE downloaded IS NULL), 0),
               max(transferred * 8.0 / seconds), now(), now()
        FROM moved WHERE seconds > 0 GROUP BY user_id, start_at
    """), {"cutoff": cutoff})


async def reset_analytics(db: AsyncSession, user_id: int) -> bool:
    if await db.get(User, user_id) is None:
        return False
    await db.execute(text("LOCK TABLE traffic_intervals IN SHARE ROW EXCLUSIVE MODE"))
    await db.execute(delete(TrafficInterval).where(TrafficInterval.user_id == user_id))
    await db.execute(delete(TrafficHour).where(TrafficHour.user_id == user_id))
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
                                               downloaded=down - last[3],
                                               transferred=up - last[2] + down - last[3]))

            previous = current
            previous_start = started
        except KeyError as exc:
            previous.clear()
            logger.warning("Analytics scan failed (missing field %r)", exc.args[0])
        except Exception as exc:
            previous.clear()
            logger.warning("Analytics scan failed (%s)", type(exc).__name__)
        try:
            async with SessionLocal.begin() as db:
                await compact_traffic(db, datetime.now(UTC))
        except Exception as exc:
            logger.warning("Analytics compaction failed (%s)", type(exc).__name__)
        await asyncio.sleep(30)


async def dashboard(db, days: int, search: str, user_id: int | None = None, minutes: int | None = None):
    now = datetime.now(UTC)
    cutoff = now - (timedelta(minutes=minutes) if minutes is not None else timedelta(days=days))
    query = text("""
        WITH samples AS (
            SELECT user_id, ended, seconds, transferred, downloaded,
                   CASE WHEN downloaded IS NULL THEN transferred ELSE 0 END AS unknown,
                   transferred * 8.0 / seconds AS peak,
                   least(seconds, extract(epoch from ended - cast(:cutoff as timestamptz))) AS duration
            FROM traffic_intervals
            WHERE ended > :cutoff AND seconds > 0
              AND (cast(:uid as integer) IS NULL OR user_id = :uid)
            UNION ALL
            SELECT user_id, hour, seconds, transferred, downloaded, unknown, peak,
                   seconds * least(1.0, extract(epoch from hour + interval '1 hour' - cast(:cutoff as timestamptz)) / 3600)
            FROM traffic_hours
            WHERE hour > cast(:cutoff as timestamptz) - interval '1 hour'
              AND (cast(:uid as integer) IS NULL OR user_id = :uid)
        ), buckets AS (
            SELECT user_id,
                   CASE WHEN cast(:uid as integer) IS NULL THEN NULL
                        WHEN :minutes = 60 THEN date_bin(
                            interval '5 minutes', ended AT TIME ZONE 'Europe/Moscow', timestamp '2000-01-01'
                        )
                        ELSE date_trunc(:unit, ended AT TIME ZONE 'Europe/Moscow') END AS bucket,
                   sum(duration) AS duration, max(peak) AS peak,
                   sum(transferred * duration / seconds) AS bytes,
                   sum(downloaded * duration / seconds) AS downloaded,
                   sum((transferred - downloaded - unknown) * duration / seconds) AS uploaded,
                   sum(unknown * duration / seconds) AS unknown
            FROM samples GROUP BY user_id, bucket
        )
        SELECT u.id, u.username, sum(b.bytes) * 8 / nullif(sum(b.duration), 0) AS average,
               max(b.peak) AS peak, sum(b.bytes) AS bytes, sum(b.downloaded) AS downloaded,
               sum(b.uploaded) AS uploaded, sum(b.unknown) AS unknown,
               json_agg(json_build_object(
                   'label', to_char(b.bucket, :pattern), 'downloaded', b.downloaded,
                   'uploaded', b.uploaded, 'unknown', b.unknown, 'peak', b.peak,
                   'average', b.bytes * 8 / b.duration
               ) ORDER BY b.bucket) FILTER (WHERE b.bucket IS NOT NULL) AS history
        FROM users u LEFT JOIN buckets b ON b.user_id = u.id
        WHERE (cast(:uid as integer) IS NULL OR u.id = :uid)
          AND (strpos(lower(u.username),lower(:search)) > 0 OR cast(u.id as text) = :search)
        GROUP BY u.id, u.username HAVING count(b.user_id) > 0 OR cast(:uid as integer) IS NOT NULL
        ORDER BY bytes DESC NULLS LAST, u.id LIMIT 10
    """)
    params = {"cutoff": cutoff, "search": search, "uid": user_id, "minutes": minutes,
              "unit": "minute" if minutes is not None else "hour" if days == 1 else "day",
              "pattern": "DD.MM HH24:MI" if minutes is not None or days == 1 else "DD.MM"}
    return (await db.execute(query, params)).mappings().all()
