from datetime import datetime
from math import ceil

from sqlalchemy import case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.accounts.model.users import User
from backend.app.billing.model.invoices import Invoice
from backend.core.enums import InvoiceStatus


async def get_by_id(db: AsyncSession, id: int) -> Invoice | None:
    result = await db.execute(select(Invoice).where(Invoice.id == id))
    return result.scalar_one_or_none()


async def list_old_pending(db: AsyncSession, cutoff: datetime) -> list[Invoice]:
    result = await db.execute(
        select(Invoice).where(Invoice.status == InvoiceStatus.PENDING, Invoice.created_at < cutoff)
    )
    return list(result.scalars().all())


async def get_pending_for_user(db: AsyncSession, user_id: int) -> Invoice | None:
    result = await db.execute(
        select(Invoice).where(
            Invoice.user_id == user_id,
            Invoice.status.in_((InvoiceStatus.PENDING, InvoiceStatus.PROCESSING)),
        )
    )
    return result.scalar_one_or_none()


async def get_pending_by_invoice_id(db: AsyncSession, invoice_id: int) -> Invoice | None:
    result = await db.execute(
        select(Invoice).where(
            Invoice.invoice_id == invoice_id,
            Invoice.status.in_((InvoiceStatus.PENDING, InvoiceStatus.PROCESSING)),
        )
    )
    return result.scalar_one_or_none()


async def list_recent_for_user(db: AsyncSession, user_id: int) -> list[Invoice]:
    result = await db.execute(
        select(Invoice)
        .where(Invoice.user_id == user_id)
        .order_by(
            case((Invoice.status.in_((InvoiceStatus.PENDING, InvoiceStatus.PROCESSING)), 0), else_=1),
            Invoice.created_at.desc(),
        )
        .limit(3)
    )
    return list(result.scalars().all())


async def get_invoices(
    db: AsyncSession,
    page: int = 1,
    limit: int = 20,
    user_id: int | None = None,
    invoice_id: int | None = None,
    invoice_db_id: int | None = None,
    username: str | None = None,
    status: InvoiceStatus | None = None,
    search: str | None = None,
) -> tuple[list[tuple[Invoice, str | None, str | None]], int, int]:
    filters = []
    if user_id is not None:
        filters.append(Invoice.user_id == user_id)
    if invoice_id is not None:
        filters.append(Invoice.invoice_id == invoice_id)
    if invoice_db_id is not None:
        filters.append(Invoice.id == invoice_db_id)
    if username is not None:
        filters.append(User.username.ilike(f"%{username.strip()}%"))
    if search:
        value = search.strip()
        numeric = int(value) if value.isascii() and value.isdecimal() else None
        matches = [User.username.ilike(f"%{value}%")]
        if numeric is not None and 0 < numeric <= 2_147_483_647:
            matches.extend((Invoice.invoice_id == numeric, Invoice.id == numeric))
        filters.append(or_(*matches))

    if status is not None:
        filters.append(Invoice.status == status.value)

    needs_user_join = username is not None or search is not None
    total_query = select(func.count()).select_from(Invoice)
    if needs_user_join:
        total_query = total_query.join(User, Invoice.user_id == User.id)
    if filters:
        total_query = total_query.where(*filters)
    total_result = await db.execute(total_query)
    total = total_result.scalar_one()
    pages = max(1, ceil(total / limit)) if total else 1
    page = min(max(page, 1), pages)
    offset = (page - 1) * limit
    invoices_query = (
        select(Invoice, User.username, User.mark)
        .outerjoin(User, Invoice.user_id == User.id)
        .order_by(
            case((Invoice.status.in_((InvoiceStatus.PENDING, InvoiceStatus.PROCESSING)), 0), else_=1),
            Invoice.created_at.desc(),
            Invoice.id.desc(),
        )
        .offset(offset)
        .limit(limit)
    )
    if filters:
        invoices_query = invoices_query.where(*filters)
    result = await db.execute(invoices_query)

    return [(invoice, username, mark) for invoice, username, mark in result.all()], total, page
