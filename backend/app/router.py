from fastapi import APIRouter, Depends

from backend.app.accounts.api import admin_registration, admin_users, register, user
from backend.app.billing.api import admin_invoices, hosting
from backend.app.notifications.api import admin_notifications, telegram_service as telegram_notifications
from backend.app.security.api import admin_security, telegram, telegram_service as telegram_security
from backend.app.subscriptions.api import analytics, xui
from backend.app.system.api import admin_banners, admin_links, banners, monitoring, root
from backend.core.deps import require_roles, require_telegram_service
from backend.core.enums import Role

admin_router = APIRouter(prefix="/admin", dependencies=[Depends(require_roles(Role.SUPERUSER, Role.ADMIN))])
admin_router.include_router(analytics.router)
admin_router.include_router(monitoring.router)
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


telegram_service_router = APIRouter(
    prefix="/telegram-service", tags=["telegram-service"], dependencies=[Depends(require_telegram_service)]
)
telegram_service_router.include_router(telegram_security.router)
telegram_service_router.include_router(telegram_notifications.router)
api_router.include_router(telegram_service_router)
