from dataclasses import dataclass

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.banners import Banner
from src.schemas.banners import (
    BANNER_BODY_MAX_LENGTH,
    BANNER_BODY_TOO_LONG,
    BANNER_TITLE_MAX_LENGTH,
    BANNER_TITLE_TOO_LONG,
    AdminBannerResponse,
    BannerResponse,
    CreateBannerRequest,
    UpdateBannerRequest,
)


@dataclass
class BannerService:
    async def get(self, db: AsyncSession) -> BannerResponse | None:
        result = await db.execute(
            select(Banner).where(Banner.is_active.is_(True)).order_by(Banner.updated_at.desc(), Banner.id.desc()).limit(1)
        )
        banner = result.scalar_one_or_none()
        return self._to_public_response(banner) if banner else None

    async def get_current(self, db: AsyncSession) -> AdminBannerResponse | None:
        result = await db.execute(
            select(Banner).where(Banner.is_active.is_(True)).order_by(Banner.updated_at.desc(), Banner.id.desc()).limit(1)
        )
        banner = result.scalar_one_or_none()
        if banner is None:
            result = await db.execute(select(Banner).order_by(Banner.updated_at.desc(), Banner.id.desc()).limit(1))
            banner = result.scalar_one_or_none()
        return self._to_admin_response(banner) if banner else None

    async def create(self, db: AsyncSession, payload: CreateBannerRequest) -> AdminBannerResponse:
        if payload.is_active:
            await self._deactivate_all(db)

        title = payload.title.strip()
        body = payload.body.strip()
        self._ensure_title_length(title)
        self._ensure_body_length(body)

        banner = Banner(
            title=title,
            body=body,
            color=payload.color,
            is_active=payload.is_active,
        )
        db.add(banner)
        await db.commit()
        await db.refresh(banner)
        return self._to_admin_response(banner)

    async def update(self, db: AsyncSession, banner_id: int, payload: UpdateBannerRequest) -> AdminBannerResponse:
        banner = await self._get_by_id(db, banner_id)

        if payload.title is not None:
            title = payload.title.strip()
            self._ensure_title_length(title)
            banner.title = title
        if payload.body is not None:
            body = payload.body.strip()
            self._ensure_body_length(body)
            banner.body = body
        if payload.color is not None:
            banner.color = payload.color
        if payload.is_active is True:
            await self._deactivate_all(db, exclude_id=banner.id)
            banner.is_active = True
        elif payload.is_active is False:
            banner.is_active = False

        await db.commit()
        await db.refresh(banner)
        return self._to_admin_response(banner)

    async def deactivate(self, db: AsyncSession, banner_id: int) -> AdminBannerResponse:
        banner = await self._get_by_id(db, banner_id)
        banner.is_active = False
        await db.commit()
        await db.refresh(banner)
        return self._to_admin_response(banner)

    async def activate(self, db: AsyncSession, banner_id: int) -> AdminBannerResponse:
        banner = await self._get_by_id(db, banner_id)
        await self._deactivate_all(db, exclude_id=banner.id)
        banner.is_active = True
        await db.commit()
        await db.refresh(banner)
        return self._to_admin_response(banner)

    async def _deactivate_all(self, db: AsyncSession, exclude_id: int | None = None) -> None:
        stmt = update(Banner).where(Banner.is_active.is_(True)).values(is_active=False)
        if exclude_id is not None:
            stmt = stmt.where(Banner.id != exclude_id)
        await db.execute(stmt)

    def _ensure_title_length(self, title: str) -> None:
        if len(title) > BANNER_TITLE_MAX_LENGTH:
            raise HTTPException(status_code=422, detail=BANNER_TITLE_TOO_LONG)

    def _ensure_body_length(self, body: str) -> None:
        if len(body) > BANNER_BODY_MAX_LENGTH:
            raise HTTPException(status_code=422, detail=BANNER_BODY_TOO_LONG)

    async def _get_by_id(self, db: AsyncSession, banner_id: int) -> Banner:
        result = await db.execute(select(Banner).where(Banner.id == banner_id))
        banner = result.scalar_one_or_none()
        if banner is None:
            raise HTTPException(status_code=404, detail="Banner not found")
        return banner

    def _to_public_response(self, banner: Banner) -> BannerResponse:
        return BannerResponse(
            id=banner.id,
            title=banner.title,
            body=banner.body,
            color=banner.color,  # type: ignore[arg-type]
            created_at=banner.created_at,
            updated_at=banner.updated_at,
        )

    def _to_admin_response(self, banner: Banner) -> AdminBannerResponse:
        return AdminBannerResponse(
            **self._to_public_response(banner).model_dump(),
            is_active=banner.is_active,
        )


def get_banner_service() -> BannerService:
    return BannerService()
