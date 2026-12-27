from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.service.users import UserService, get_user_service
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


@router.post("/login-link/{telegram_id}")
async def reset_login_link(
    telegram_id: int, db: AsyncSession = Depends(get_db), users: UserService = Depends(get_user_service)
) -> str:
    return await users.refresh_telegram_token(db, telegram_id)
