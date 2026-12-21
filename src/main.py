from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi_cache import FastAPICache
from fastapi_cache.backends.inmemory import InMemoryBackend

from src.app.router import api_router
from src.core.cache import request_key_builder
from src.core.enums import ServiceStatus
from src.core.handlers import register_exception_handlers
from src.core.logger import logger
from src.core.settings import settings
from src.database.models import Base
from src.database.session import engine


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
