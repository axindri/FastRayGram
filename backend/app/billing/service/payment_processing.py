from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.service.users import UserService
from backend.app.billing.schema.hosting import InvoiceResponse
from backend.app.billing.service.calculations import renewal_days_or_default
from backend.app.billing.service.hosting import HostingService
from backend.app.subscriptions.service.xui import XuiService


async def check_and_apply_payments(
    db: AsyncSession,
    hosting_service: HostingService,
    xui_service: XuiService,
    user_service: UserService,
) -> list[InvoiceResponse]:
    paid_invoices = await hosting_service.check_invoices(db)
    for invoice in paid_invoices:
        user = await user_service.get_by_id(db, invoice.user_id)
        if user is None:
            continue
        renewal_days = renewal_days_or_default(invoice.amount)
        await xui_service.extend_client_subscription(user.username, renewal_days)
        await xui_service.reset_client_traffic_by_email(user.username)
    return paid_invoices
