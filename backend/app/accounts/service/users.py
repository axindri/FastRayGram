from typing import Literal
from dataclasses import dataclass
from datetime import datetime

from fastapi import Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.crud import users as users_crud
from backend.app.accounts.model.users import User
from backend.app.accounts.schema.users import (
    AdminUserResponse,
    CreateUserRequest,
    UpdateUserRoleResponse,
    UserProfileResponse,
    UserStatsResponse,
)
from backend.app.billing.crud import invoices as invoices_crud
from backend.app.billing.schema.hosting import InvoiceResponse
from backend.app.subscriptions.schema.xui import (
    ClientResponse,
    CreateClientRequest,
    UpdateClientRequest,
)
from backend.app.subscriptions.service.xui import XuiService, get_xui_service
from backend.core.enums import Role
from backend.core.jwt import JwtService, get_jwt_service
from backend.core.logger import get_logger
from backend.core.settings import settings

logger = get_logger()


@dataclass
class UserService:
    jwt_service: JwtService
    xui_service: XuiService

    async def create_as_admin(self, db: AsyncSession, user: CreateUserRequest, actor_role: Role) -> str:
        if user.role == Role.SUPERUSER:
            raise HTTPException(status_code=400, detail="Superuser cannot be created")
        if actor_role == Role.ADMIN and user.role == Role.ADMIN:
            raise HTTPException(status_code=400, detail="Admin cannot create another admin")
        return await self.create(db, user)

    async def create(
        self,
        db: AsyncSession,
        user: CreateUserRequest,
        *,
        registration_code_id: int | None = None,
        commit: bool = True,
    ) -> str:
        token_position = 0
        await self.xui_service.add_client_to_inbounds(
            CreateClientRequest(
                email=user.username,
                comment=user.mark,
                flow=user.flow,
                total_gb=user.total_gb,
                expiry_time_days=user.expiry_time_days,
                limit_ips=user.limit_ips,
                enable=user.enable,
            )
        )

        db_user = User(
            username=user.username,
            role=user.role,
            mark=user.mark,
            token_position=token_position,
            registration_code_id=registration_code_id,
        )
        db.add(db_user)
        await db.flush()
        if commit:
            await db.commit()
        issued_at = datetime.now()
        jwt_data = {
            "sub": str(db_user.id),
            "role": str(db_user.role),
            "iat": issued_at.timestamp(),
            "token_position": token_position,
        }
        logger.debug(f"Create user with: {jwt_data}")
        jwt_token = await self.jwt_service.encode(jwt_data)
        return jwt_token

    async def get_by_id(self, db: AsyncSession, id: int) -> User | None:
        return await users_crud.get_by_id(db, id)

    async def get_by_username(self, db: AsyncSession, username: str) -> User | None:
        return await users_crud.get_by_username(db, username)

    def _to_admin_user_response(self, user: User, registration_codes: dict[int, str]) -> AdminUserResponse:
        registration_code = None
        if user.registration_code_id is not None:
            registration_code = registration_codes.get(user.registration_code_id)

        return AdminUserResponse(
            id=user.id,
            username=user.username,
            role=user.role,
            mark=user.mark,
            registration_code=registration_code,
            telegram_id=user.telegram_id,
            telegram_username=user.telegram_username,
            telegram_verified_at=user.telegram_verified_at,
        )

    async def list_users(
        self,
        db: AsyncSession,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
        user_id: int | None = None,
        role: Role | None = None,
        include_id: bool = False,
        sort: Literal["id", "created_at"] = "id",
    ) -> tuple[list[AdminUserResponse], int, int]:
        users, total, page = await users_crud.list_users(db, page, limit, search, user_id, role, include_id, sort)
        registration_codes = await users_crud.registration_codes_by_ids(
            db,
            [user.registration_code_id for user in users if user.registration_code_id is not None],
        )
        items = [self._to_admin_user_response(user, registration_codes) for user in users]
        return items, total, page

    async def get_admin_user(self, db: AsyncSession, id: int) -> AdminUserResponse:
        user = await self.get_by_id(db, id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")

        registration_codes = await users_crud.registration_codes_by_ids(
            db,
            [user.registration_code_id] if user.registration_code_id is not None else [],
        )
        return self._to_admin_user_response(user, registration_codes)

    async def get_user_stats(self, db: AsyncSession) -> UserStatsResponse:
        counts = await users_crud.get_role_counts(db)
        return UserStatsResponse(
            total=sum(counts.values()),
            users=counts.get(Role.USER, 0),
            admins=counts.get(Role.ADMIN, 0),
        )

    async def get_profile(self, db: AsyncSession, user: User) -> UserProfileResponse:
        if user.role == Role.SUPERUSER:
            return UserProfileResponse(id=0, username=Role.SUPERUSER, role=Role.SUPERUSER, invoices=[])
        return await self.get_user_profile_by_id(db, user.id)

    async def get_user_profile_by_id(self, db: AsyncSession, id: int) -> UserProfileResponse:
        user = await self.get_by_id(db, id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        invoices = await invoices_crud.list_recent_for_user(db, id)
        return UserProfileResponse(
            id=user.id,
            username=user.username,
            role=user.role,
            invoices=[InvoiceResponse.model_validate(invoice) for invoice in invoices],
            telegram_notifications_enabled=user.telegram_notifications_enabled,
            telegram_verified=user.telegram_verified_at is not None,
            telegram_id=user.telegram_id,
            telegram_username=user.telegram_username,
        )

    async def delete(self, db: AsyncSession, id: int) -> int:
        user = await self.get_by_id(db, id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")

        xui_client = await self.xui_service.get_client_by_email(user.username)
        if xui_client is not None:
            await self.xui_service.delete_client_by_email(user.username)

        await db.delete(user)
        await db.commit()
        return id

    async def refresh_telegram_token(self, db: AsyncSession, telegram_id: int) -> str:
        user = await users_crud.lock_verified_telegram_user(db, telegram_id)
        if user is None:
            raise HTTPException(status_code=404, detail="Telegram не привязан")
        return await self.refresh_own_token(db, user)

    async def refresh_own_token(self, db: AsyncSession, user: User) -> str:
        if user.role == Role.SUPERUSER:
            raise HTTPException(status_code=400, detail="Superuser token cannot be refreshed")
        return await self.refresh_token(db, user.id)

    async def refresh_token(self, db: AsyncSession, id: int) -> str:
        user = await self.get_by_id(db, id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        token_position = user.token_position + 1
        user.token_position = token_position
        await db.flush()
        await db.commit()
        issued_at = datetime.now()
        jwt_data = {
            "sub": str(user.id),
            "role": str(user.role),
            "iat": issued_at.timestamp(),
            "token_position": token_position,
        }
        logger.debug(f"Refresh token for user {user.id} with: {jwt_data}")
        jwt_token = await self.jwt_service.encode(jwt_data)
        return jwt_token

    async def _encode_user_token(self, user: User) -> str:
        issued_at = datetime.now()
        jwt_data = {
            "sub": str(user.id),
            "role": str(user.role),
            "iat": issued_at.timestamp(),
            "token_position": user.token_position,
        }
        logger.debug(f"Issue token for user {user.id} with: {jwt_data}")
        return await self.jwt_service.encode(jwt_data)

    async def update_role(self, db: AsyncSession, id: int, role: Role, actor_role: Role) -> UpdateUserRoleResponse:
        if role == Role.SUPERUSER:
            raise HTTPException(status_code=400, detail="Superuser role cannot be assigned")

        user = await self.get_by_id(db, id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        if user.role == Role.SUPERUSER:
            raise HTTPException(status_code=400, detail="Superuser role cannot be changed")
        if actor_role == Role.ADMIN and role == Role.ADMIN:
            raise HTTPException(status_code=400, detail="Admin cannot assign admin role")
        if actor_role == Role.ADMIN and user.role == Role.ADMIN:
            raise HTTPException(status_code=400, detail="Admin cannot change another admin")

        user.role = role
        user.token_position += 1
        await db.flush()
        await db.commit()
        token = await self._encode_user_token(user)
        admin_user = await self.get_admin_user(db, user.id)
        return UpdateUserRoleResponse(user=admin_user, token=token)

    async def update_mark(self, db: AsyncSession, id: int, mark: str) -> AdminUserResponse:
        user = await self.get_by_id(db, id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        if user.role == Role.SUPERUSER:
            raise HTTPException(status_code=400, detail="Superuser mark cannot be changed")

        user.mark = mark
        xui_client = await self.xui_service.get_client_by_email(user.username)
        if xui_client is not None:
            await self.xui_service.update_client_by_email(user.username, UpdateClientRequest(comment=mark))

        await db.flush()
        await db.commit()
        return await self.get_admin_user(db, user.id)

    async def get_xui_user_profile_by_id(self, db: AsyncSession, id: int) -> ClientResponse:
        user = await self.get_by_id(db, id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        xui_client = await self.xui_service.get_client_by_email(user.username)
        if xui_client is None:
            raise HTTPException(status_code=400, detail="User not found in XUI")
        return ClientResponse.model_validate(xui_client)


def get_user_service(
    jwt_service: JwtService = Depends(get_jwt_service), xui_service: XuiService = Depends(get_xui_service)
) -> UserService:
    return UserService(jwt_service=jwt_service, xui_service=xui_service)
