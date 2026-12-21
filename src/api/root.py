from fastapi import APIRouter, Depends

from src.core.cache import app_cache
from src.core.deps import require_roles
from src.core.enums import Role, ServiceStatus
from src.core.settings import settings
from src.services.hosting import HostingService, get_hosting_service
from src.services.xui import XuiService, get_xui_service

router = APIRouter(
    tags=["root"],
    dependencies=[Depends(require_roles(Role.USER, Role.ADMIN, Role.SUPERUSER))],
)


@router.get("/status")
@app_cache()
async def read_v2_status(
    xui_service: XuiService = Depends(get_xui_service),
    hosting_service: HostingService = Depends(get_hosting_service),
) -> dict:
    xui_version, xui_status = await xui_service.get_panel_status()
    hosting_status = await hosting_service.get_status()

    return {
        "API": {
            "version": settings.app.version,
            "status": ServiceStatus.OK,
        },
        "XUI-Panel": {
            "version": xui_version,
            "status": xui_status,
        },
        "Hosting API": {
            "status": hosting_status,
        },
        "avilable_statuses": list(ServiceStatus),
    }


@router.get("/config")
async def app_config() -> dict[str, str | int]:
    return {
        "version": settings.app.version,
        "invoice_day_price": settings.payment.invoice_day_price,
        "min_payment_days": settings.payment.min_payment_days,
        "max_payment_days": settings.payment.max_payment_days,
        "min_invoice_amount": settings.payment.min_invoice_amount,
        "max_invoice_amount": settings.payment.max_invoice_amount,
        "default_expiry_time_days": settings.app.default_expiry_time_days,
        "registration_expiry_time_days": settings.app.registration_expiry_time_days,
        "default_limit_ips": settings.app.default_limit_ips,
        "default_flow": settings.app.default_flow,
        "currency": settings.payment.currency,
        "decimal_places": settings.app.decimal_places,
        "boosty_url": settings.app.boosty_url,
        "github_url": settings.app.github_url,
        "telegram_bot_url": settings.app.telegram_bot_url,
        "help_url": settings.app.help_url,
    }
