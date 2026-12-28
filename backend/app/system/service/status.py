from shutil import disk_usage

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.billing.service.hosting import HostingService
from backend.app.subscriptions.service.xui import XuiService
from backend.core.enums import ServiceStatus
from backend.core.settings import settings


async def service_status(xui_service: XuiService, hosting_service: HostingService) -> dict:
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


def public_config() -> dict[str, str | int]:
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


async def disk_status(db: AsyncSession) -> dict[str, int | None]:
    try:
        usage = disk_usage("/mnt/server-disk")
    except OSError:
        usage = None
    analytics_bytes = await db.scalar(text("""
        SELECT pg_total_relation_size('traffic_intervals') + pg_total_relation_size('traffic_hours')
    """))
    return {
        "total": usage.total if usage else None,
        "free": usage.free if usage else None,
        "used": usage.used if usage else None,
        "analytics_bytes": analytics_bytes,
    }
