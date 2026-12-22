from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.system.schema.banners import (
    AdminBannerResponse,
    CreateBannerRequest,
    UpdateBannerRequest,
)
from backend.app.system.service.banners import BannerService, get_banner_service
from backend.database.session import get_db

router = APIRouter(tags=["admin:banners"])


@router.get("/banner")
async def read_current_banner(
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse | None:
    return await banner_service.get_current(db)


@router.post("/banner")
async def create_banner(
    payload: CreateBannerRequest,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.create(db, payload)


@router.post("/banner/{id}")
async def update_banner(
    id: int,
    payload: UpdateBannerRequest,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.update(db, id, payload)


@router.post("/banner/{id}/activate")
async def activate_banner(
    id: int,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.activate(db, id)


@router.post("/banner/{id}/deactivate")
async def deactivate_banner(
    id: int,
    db: AsyncSession = Depends(get_db),
    banner_service: BannerService = Depends(get_banner_service),
) -> AdminBannerResponse:
    return await banner_service.deactivate(db, id)
