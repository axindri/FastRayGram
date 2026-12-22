from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.security.crud import challenges
from backend.app.security.schema.telegram_service import ChallengeRequest, ChallengeResponse
from backend.app.security.service.telegram import CODE_TTL, issue_challenge
from backend.database.session import get_db

router = APIRouter()


@router.post("/challenges")
async def create_challenge(payload: ChallengeRequest, db: AsyncSession = Depends(get_db)) -> ChallengeResponse:
    code = await issue_challenge(db, payload.telegram_id, payload.username)
    return ChallengeResponse(code=code, ttl_seconds=int(CODE_TTL.total_seconds()))


@router.post("/challenges/cleanup", status_code=204)
async def cleanup_challenges(db: AsyncSession = Depends(get_db)) -> None:
    await challenges.delete_expired(db)
    await db.commit()
