from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.system.schema.banners import BannerResponse
from backend.app.system.service.banners import BannerService, get_banner_service
from backend.core.deps import require_roles
from backend.core.enums import Role
from backend.database.session import get_db

router = APIRouter(
    tags=["banner"],
    dependencies=[Depends(require_roles(Role.USER, Role.ADMIN, Role.SUPERUSER))],
)


@router.get("/banner")
async def read_banner(
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> BannerResponse | None:
    return await banner_service.get(db)
