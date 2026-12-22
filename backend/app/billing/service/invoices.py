from dataclasses import dataclass
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.billing.crud import invoices as invoices_crud
from backend.app.billing.schema.hosting import InvoiceResponse
from backend.app.billing.schema.invoices import AdminInvoiceResponse
from backend.core.enums import InvoiceStatus
from backend.core.logger import logger


@dataclass
class InvoiceService:
    async def cancel_invoice(self, db: AsyncSession, id: int) -> InvoiceResponse:
        invoice = await invoices_crud.get_by_id(db, id)
        if invoice is None:
            raise HTTPException(status_code=404, detail="Invoice not found")
        if invoice.status == InvoiceStatus.PAID:
            raise HTTPException(status_code=400, detail="Paid invoice cannot be cancelled")

        invoice.status = InvoiceStatus.CANCELLED
        await db.commit()
        await db.refresh(invoice)
        logger.debug(f"Set invoice {invoice.invoice_id} status to CANCELLED")
        return InvoiceResponse.model_validate(invoice)

    async def cancel_old_invoices(self, db: AsyncSession) -> None:
        db_invoices = await invoices_crud.list_old_pending(db, datetime.now() - timedelta(hours=1))
        logger.debug(f"Found {len(db_invoices)} old invoices to cancel")
        for invoice in db_invoices:
            invoice.status = InvoiceStatus.CANCELLED
            logger.debug(f"Set invoice {invoice.invoice_id} status to CANCELLED because it's old")
            await db.commit()

    async def get_invoices(
        self,
        db: AsyncSession,
        page: int = 1,
        limit: int = 20,
        user_id: int | None = None,
        invoice_id: int | None = None,
        invoice_db_id: int | None = None,
        username: str | None = None,
        status: InvoiceStatus | None = None,
        search: str | None = None,
    ) -> tuple[list[AdminInvoiceResponse], int, int]:
        rows, total, page = await invoices_crud.get_invoices(
            db, page, limit, user_id, invoice_id, invoice_db_id, username, status, search
        )
        items = [
            AdminInvoiceResponse(
                id=invoice.id,
                invoice_id=invoice.invoice_id,
                user_id=invoice.user_id,
                username=username or "",
                mark=mark or "",
                payment_uuid=invoice.payment_uuid,
                confirmation_url=invoice.confirmation_url,
                amount=invoice.amount,
                status=invoice.status,
                created_at=invoice.created_at,
                updated_at=invoice.updated_at,
            )
            for invoice, username, mark in rows
        ]
        return items, total, page


async def get_invoice_service() -> InvoiceService:
    return InvoiceService()
