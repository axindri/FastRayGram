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
    required = {
        "APP__JWT_SECRET": settings.app.jwt_secret,
        "APP__SUPERUSER_TOKEN": settings.app.superuser_token,
        "DB__PASSWORD": settings.database.password,
        "XUI__URL": settings.xui.url,
        "XUI__API_KEY": settings.xui.api_key,
        "XUI__SUB_URL": settings.xui.sub_url,
        "HOSTING__TOKEN": settings.hosting.token,
        "HOSTING__BASE_URL": settings.hosting.base_url,
        "HOSTING__SERVERS_URL": settings.hosting.servers_url,
    }
    missing = [name for name, value in required.items() if not value.strip()]
    if missing:
        raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")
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

init_msg = f"""
=========================
Fast Ray Gram API v{settings.app.version}
=========================
Debug: {settings.app.debug}
Host: {settings.app.host} Port: {settings.app.port}
"""

logger.info(init_msg)


@app.get("/api/health")
async def app_health() -> dict[str, ServiceStatus]:
    return {"status": ServiceStatus.OK}
