from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi_cache import FastAPICache
from fastapi_cache.backends.inmemory import InMemoryBackend

from backend.app.router import api_router
from backend.core.cache import request_key_builder
from backend.core.enums import ServiceStatus
from backend.core.handlers import register_exception_handlers
from backend.core.logger import logger
from backend.core.settings import settings
from backend.database.models import Base
from backend.database.session import engine


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


@asynccontextmanager
async def lifespan(app: FastAPI):
    FastAPICache.init(
        InMemoryBackend(),
        prefix=settings.cache.namespace,
        key_builder=request_key_builder,
    )
    await init_db()
    try:
        yield
    finally:
        await engine.dispose()


app = FastAPI(
    title=settings.app.name,
    version=settings.app.version,
    lifespan=lifespan,
)

register_exception_handlers(app)

app.include_router(api_router)

init_msg = """
=========================
Fast Ray Gram API v%s
=========================
Debug: %s
Host: %s Port: %s
""" % (
    settings.app.version,
    settings.app.debug,
    settings.app.host,
    settings.app.port,
)

logger.info(init_msg)


@app.get("/api/health")
async def app_health() -> dict[str, ServiceStatus]:
    return {"status": ServiceStatus.OK}
