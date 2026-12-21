from fastapi import APIRouter, Depends

from src.app.billing.service.hosting import HostingService, get_hosting_service
from src.app.subscriptions.service.xui import XuiService, get_xui_service
from src.app.system.service.status import public_config, service_status
from src.core.cache import app_cache
from src.core.deps import require_roles
from src.core.enums import Role

router = APIRouter(
    tags=["root"],
    dependencies=[Depends(require_roles(Role.USER, Role.ADMIN, Role.SUPERUSER))],
)


@router.get("/status")
@app_cache()
async def read_v2_status(
    xui_service: XuiService = Depends(get_xui_service),
    hosting_service: HostingService = Depends(get_hosting_service),
) -> dict:
    return await service_status(xui_service, hosting_service)


@router.get("/config")
async def app_config() -> dict[str, str | int]:
    return public_config()
