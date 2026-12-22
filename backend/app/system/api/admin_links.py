from fastapi import APIRouter

from backend.core.settings import settings

router = APIRouter(tags=["admin:links"])


@router.get("/links")
async def admin_links() -> dict[str, str]:
    return {
        "swagger_url": "/docs",
        "xui_panel_url": settings.xui.url,
        "servers_url": settings.hosting.servers_url,
    }
