from dataclasses import dataclass

from fastapi import HTTPException
from httpx import AsyncClient, HTTPError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.enums import InvoiceStatus, ServiceStatus
from src.core.logger import logger
from src.core.settings import settings
from src.core.upstream import raise_upstream_error
from src.schemas.hosting import (
    FinancesResponse,
    HostingServerResponse,
    HostingServersResponse,
    InvoiceResponse,
    NewInvoiceRequest,
    PaymentResponse,
)
from src.models.invoices import Invoice
from src.services.admin import AdminService, get_admin_service


@dataclass
class HostingService:
    token: str
    base_url: str
    timeout: int
    admin_service: AdminService

    @property
    def auth_header(self) -> dict[str, str]:
        return {
            "x-api-key": f"{self.token}",
            "Content-Type": "application/json",
        }

    async def get_status(self) -> ServiceStatus:
        try:
            url = f"{self.base_url}/accounts/me"
            response = await AsyncClient(timeout=self.timeout).get(url, headers=self.auth_header)
            response.raise_for_status()
            return ServiceStatus.OK
        except Exception as error:
            logger.error(f"Error getting Hosting status: {error}")
            return ServiceStatus.ERROR

    async def get_finances(self) -> FinancesResponse:
        try:
            url = f"{self.base_url}/accounts/me"

            response = await AsyncClient(timeout=self.timeout).get(url, headers=self.auth_header)
            response.raise_for_status()
            data = response.json()
            return FinancesResponse(
                balance=data["balance"] / (10**settings.app.decimal_places),
                currency=data["currency"],
            )
        except HTTPError as error:
            logger.error(f"Hosting finances request failed: {error}")
            raise_upstream_error("hosting service", "Hosting API unavailable", error)
        except (KeyError, TypeError, ValueError) as error:
            logger.error(f"Hosting finances response is invalid: {error}")
            raise HTTPException(status_code=503, detail="Hosting API unavailable") from error

    async def get_services(self) -> HostingServersResponse:
        try:
            return await self._load_services()
        except HTTPError as error:
            logger.error(f"Hosting services request failed: {error}")
            raise_upstream_error("hosting service", "Hosting API unavailable", error)
        except (KeyError, TypeError, ValueError) as error:
            logger.error(f"Hosting services response is invalid: {error}")
            raise HTTPException(status_code=503, detail="Hosting API unavailable") from error

    async def _load_services(self) -> HostingServersResponse:
        headers = {
            **self.auth_header,
            "Accept": "application/json",
        }

        async with AsyncClient(timeout=self.timeout) as client:
            account_response = await client.get(f"{self.base_url}/accounts/me", headers=headers)
            account_response.raise_for_status()
            account = account_response.json()

            items: list[dict] = []
            offset = 0
            limit = 50
            total = 0

            while True:
                response = await client.get(
                    f"{self.base_url}/services",
                    params={"offset": offset, "limit": limit},
                    headers=headers,
                )
                response.raise_for_status()
                data = response.json()
                page_items = data.get("items") or []
                total = int(data.get("total") or len(page_items))
                items.extend(page_items)

                if not page_items or len(items) >= total:
                    break
                offset += limit

        servers = []
        for item in items:
            product = item.get("product") or {}
            raw_prices = product.get("prices") or {}
            prices = {
                str(term): int(amount)
                for term, amount in raw_prices.items()
                if isinstance(amount, (int, float))
            }
            payment_term = str(item.get("paymentTerm") or "")
            price = item.get("price")
            if price is None:
                price = prices.get(payment_term, 0)
            auto_prolong = item.get("autoProlong")
            if auto_prolong is None:
                auto_prolong = item.get("auto_prolong", item.get("autoRenew", False))

            servers.append(
                HostingServerResponse(
                    id=int(item["id"]),
                    name=str(item.get("name") or item.get("productName") or f"#{item['id']}"),
                    ip=str(item.get("ip") or ""),
                    status=str(item.get("status") or ""),
                    payment_term=payment_term,
                    auto_prolong=bool(auto_prolong),
                    product_name=str(item.get("productName") or product.get("name") or ""),
                    location_code=str(item.get("locationCode") or ""),
                    type_slug=str(item.get("typeSlug") or product.get("typeSlug") or ""),
                    price=int(price or 0),
                    prices=prices,
                    created_at=item.get("createdAt"),
                    expires_at=item.get("expiresAt"),
                )
            )

        return HostingServersResponse(
            items=servers,
            total=total,
            currency=str(account.get("currency") or settings.payment.currency),
            decimal_places=settings.app.decimal_places,
        )

    async def get_payments(self) -> list[PaymentResponse]:
        try:
            url = f"{self.base_url}/billing/transactions"
            params = {"sort": "id DESC", "limit": 30, "offset": 0, "filter": '[["status","performed"]]'}
            headers = {
                **self.auth_header,
                "Accept": "application/json",
            }
            response = await AsyncClient(timeout=self.timeout).get(url, params=params, headers=headers)
            response.raise_for_status()
            data = response.json()
            return [
                PaymentResponse(
                    invoice_id=item["invoiceId"],
                    amount=item["amount"],
                    status=item["status"],
                    created_at=item["createdAt"],
                    updated_at=item["performedAt"],
                )
                for item in data.get("items") or []
            ]
        except HTTPError as error:
            logger.error(f"Hosting payments request failed: {error}")
            raise_upstream_error("hosting service", "Hosting API unavailable", error)
        except (KeyError, TypeError, ValueError) as error:
            logger.error(f"Hosting payments response is invalid: {error}")
            raise HTTPException(status_code=503, detail="Hosting API unavailable") from error

    async def _get_pending_db_invoice(self, db: AsyncSession, user_id: int) -> Invoice | None:
        db_invoice = await db.execute(
            select(Invoice).where(
                Invoice.user_id == user_id,
                Invoice.status.in_((InvoiceStatus.PENDING, InvoiceStatus.PROCESSING)),
            )
        )
        return db_invoice.scalar_one_or_none()

    async def new_invoice(self, db: AsyncSession, user_id: int, request: NewInvoiceRequest) -> InvoiceResponse:
        if (db_invoice := await self._get_pending_db_invoice(db, user_id)) is not None:
            logger.debug(f"Found pending invoice {db_invoice.id} for user {user_id}")
            return InvoiceResponse.model_validate(db_invoice)

        try:
            url = f"{self.base_url}/billing/invoices"
            headers = {
                **self.auth_header,
                "Accept": "application/json",
            }
            response = await AsyncClient(timeout=self.timeout).post(
                url,
                headers=headers,
                json=request.model_dump(),
            )
            response.raise_for_status()
            data = response.json()

            invoice = Invoice(
                invoice_id=int(data["id"]),
                user_id=user_id,
                payment_uuid=data["externalId"],
                confirmation_url=data["payload"]["url"],
                amount=int(data["amount"]),
                status=InvoiceStatus.PENDING,
            )
        except HTTPError as error:
            logger.error(f"Hosting invoice request failed: {error}")
            raise_upstream_error("hosting service", "Hosting API unavailable", error)
        except (KeyError, TypeError, ValueError) as error:
            logger.error(f"Hosting invoice response is invalid: {error}")
            raise HTTPException(status_code=503, detail="Hosting API unavailable") from error

        db.add(invoice)
        await db.commit()

        return InvoiceResponse.model_validate(invoice)

    async def check_invoices(self, db: AsyncSession) -> list[InvoiceResponse]:
        await self.admin_service.cancel_old_invoices(db)
        payments = await self.get_payments()
        logger.debug(f"Found {len(payments)} payments to check")

        payed_invoices = []
        for payment in payments:
            invoice = await db.execute(
                select(Invoice).where(
                    Invoice.invoice_id == payment.invoice_id,
                    Invoice.status.in_((InvoiceStatus.PENDING, InvoiceStatus.PROCESSING)),
                )
            )
            invoice = invoice.scalar_one_or_none()
            if invoice is not None:
                invoice.status = InvoiceStatus.PAID
                logger.debug(f"Set invoice {invoice.invoice_id} status to PAID")
                await db.commit()
                payed_invoices.append(invoice)

        return [InvoiceResponse.model_validate(invoice) for invoice in payed_invoices]


async def get_hosting_service() -> HostingService:
    return HostingService(
        token=settings.hosting.token,
        base_url=settings.hosting.base_url,
        timeout=settings.app.request_timeout,
        admin_service=await get_admin_service(),
    )
