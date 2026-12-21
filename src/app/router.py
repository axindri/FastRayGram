from fastapi import APIRouter, Depends

from src.app.accounts.api import admin_registration, admin_users, register, user
from src.app.billing.api import admin_invoices, hosting
from src.app.notifications.api import admin_notifications
from src.app.security.api import admin_security, telegram
from src.app.subscriptions.api import xui
from src.app.system.api import admin_banners, admin_links, banners, root
from src.core.deps import require_roles
from src.core.enums import Role

admin_router = APIRouter(
    prefix="/admin", tags=["admin"], dependencies=[Depends(require_roles(Role.SUPERUSER, Role.ADMIN))]
)
admin_router.include_router(admin_links.router)
admin_router.include_router(admin_users.router)
admin_router.include_router(admin_invoices.router)
admin_router.include_router(admin_banners.router)
admin_router.include_router(admin_notifications.router)
admin_router.include_router(admin_registration.router)
admin_router.include_router(admin_security.router)

api_router = APIRouter(prefix="/api")
api_router.include_router(register.router)
api_router.include_router(telegram.router)
api_router.include_router(banners.router)
api_router.include_router(root.router)
api_router.include_router(admin_router)
api_router.include_router(user.router)
api_router.include_router(xui.router)
api_router.include_router(hosting.router)
