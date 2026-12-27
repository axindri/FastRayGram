from typing import Literal
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.accounts.schema.users import (
    AdminUserResponse,
    CreateUserRequest,
    UpdateUserMarkRequest,
    UpdateUserRoleRequest,
    UpdateUserRoleResponse,
    UserStatsResponse,
)
from backend.app.accounts.service.users import UserService, get_user_service
from backend.app.security.schema.telegram import AdminTelegramLinkRequest
from backend.app.security.service.telegram import admin_set_telegram
from backend.common.fields import USERNAME_MAX_LENGTH
from backend.common.pagination import PaginatedResponse, build_paginated_response
from backend.core.deps import get_current_user
from backend.core.enums import Role
from backend.database.session import get_db

router = APIRouter(tags=["admin:users"])


@router.get("/users/stats")
async def get_user_stats(
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> UserStatsResponse:
    return await user_service.get_user_stats(db)


@router.get("/users")
async def list_users(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=USERNAME_MAX_LENGTH),
    user_id: int | None = Query(default=None, ge=1),
    role: Role | None = None,
    include_id: bool = False,
    sort: Literal["id", "created_at"] = "id",
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> PaginatedResponse[AdminUserResponse]:
    items, total, page = await user_service.list_users(
        db, page=page, limit=limit, search=search, user_id=user_id, role=role, include_id=include_id, sort=sort
    )
    return build_paginated_response(items, total, page, limit)


@router.post("/users/create")
async def create_user(
    new_user: CreateUserRequest,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
    current_user: User = Depends(get_current_user),
) -> str:
    return await user_service.create_as_admin(db, new_user, current_user.role)


@router.post("/users/{id}/refresh-token")
async def refresh_token(
    id: int,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> str:
    return await user_service.refresh_token(db, id)


@router.post("/users/{id}/role")
async def update_user_role(
    id: int,
    payload: UpdateUserRoleRequest,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
    current_user: User = Depends(get_current_user),
) -> UpdateUserRoleResponse:
    return await user_service.update_role(db, id, payload.role, current_user.role)


@router.post("/users/{id}/mark")
async def update_user_mark(
    id: int,
    payload: UpdateUserMarkRequest,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> AdminUserResponse:
    return await user_service.update_mark(db, id, payload.mark)


@router.put("/users/{id}/telegram")
async def update_user_telegram(
    id: int,
    payload: AdminTelegramLinkRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    user_service: UserService = Depends(get_user_service),
) -> AdminUserResponse:
    await admin_set_telegram(db, current_user, id, payload.telegram_id)
    return await user_service.get_admin_user(db, id)


@router.get("/users/get/{id}")
async def get_user(
    id: int,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> AdminUserResponse:
    return await user_service.get_admin_user(db, id)


@router.delete("/users/delete/{id}")
async def delete_user(
    id: int,
    db: AsyncSession = Depends(get_db),
    user_service: UserService = Depends(get_user_service),
) -> None:
    return await user_service.delete(db, id)
