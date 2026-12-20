from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.schemas.banners import BannerResponse
from src.services.banners import BannerService, get_banner_service
from src.services.db import get_db

router = APIRouter(tags=["banner"])


@router.get("/banner")
async def read_banner(
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> BannerResponse | None:
    return await banner_service.get(db)
