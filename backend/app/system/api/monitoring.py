from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.system.service.status import disk_status
from backend.database.session import get_db

router = APIRouter(tags=["admin:monitoring"])


@router.get("/monitoring/disk")
async def read_disk_status(db: AsyncSession = Depends(get_db)) -> dict[str, int | None]:
    return await disk_status(db)
