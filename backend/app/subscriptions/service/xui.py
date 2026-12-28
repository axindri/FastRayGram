import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from fastapi import HTTPException
from httpx import AsyncClient, HTTPError

from backend.app.subscriptions.schema.xui import (
    ClientResponse,
    CreateClientRequest,
    UpdateClientRequest,
)
from backend.app.subscriptions.service.expiry import extended_subscription_expiry
from backend.core.enums import ServiceStatus
from backend.core.logger import logger
from backend.core.settings import settings
from backend.core.upstream import raise_upstream_error


@dataclass
class XuiService:
    url: str
    api_key: str
    timeout: int

    @property
    def auth_header(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key}",
        }

    async def _request(self, method: str, path: str, *, timeout: int | None = None, **kwargs: Any) -> Any:
        try:
            async with AsyncClient(timeout=timeout or self.timeout) as client:
                response = await client.request(
                    method,
                    f"{self.url}{path}",
                    headers=self.auth_header,
                    **kwargs,
                )
                response.raise_for_status()
                return response.json()
        except HTTPError as error:
            logger.error(f"XUI request failed: {error}")
            raise_upstream_error("XUI", "XUI API unavailable", error)
        except (KeyError, TypeError, ValueError) as error:
            logger.error(f"XUI response is invalid: {error}")
            raise HTTPException(status_code=503, detail="XUI API unavailable") from error

    async def traffic_snapshot(self):
        counters = {}
        page = 1
        while True:
            data = await self._request("GET", "/panel/api/clients/list/paged",
                                       params={"page": page, "pageSize": 50})
            if not data["success"]:
                raise ValueError("Client list unavailable")
            result = data["obj"]
            rows = result["items"]
            for row in rows:
                traffic = row.get("traffic")
                if traffic is None:
                    continue
                identity = traffic.get("id", row.get("id"))
                if identity is None or not row.get("email") or not all(
                    isinstance(traffic.get(key), int) for key in ("up", "down")
                ):
                    logger.warning("Skipping incomplete XUI traffic record on page %d", page)
                    continue
                counters[row["email"]] = (identity, traffic["up"], traffic["down"])
            if len(rows) < 50 or page * 50 >= result["total"]:
                return counters
            page += 1

    async def get_version(self) -> str:
        data = await self._request("GET", "/panel/api/server/status", timeout=2)
        logger.debug(f"XUI status data: {data}")
        return data["obj"]["panelVersion"]

    async def get_panel_status(self) -> tuple[str, ServiceStatus]:
        try:
            return await self.get_version(), ServiceStatus.OK
        except Exception as error:
            logger.error(f"Error getting XUI version: {error}")
            return "0.0.0", ServiceStatus.ERROR

    async def get_inbounds_ids(self) -> list[int]:
        data = await self._request("GET", "/panel/api/inbounds/list/slim")
        return [int(item["id"]) for item in data["obj"] if item["enable"] is True]

    async def add_client_to_inbounds(self, client: CreateClientRequest, inbounds_ids: list[int] | None = None) -> str:
        if inbounds_ids is None:
            inbounds_ids = await self.get_inbounds_ids()
        client_payload: dict[str, str | int | bool] = {
            "email": client.email,
            "subId": str(uuid.uuid4()),
            "comment": client.comment,
            "totalGB": client.total_gb * (1024**3),
            "expiryTime": int((datetime.now() + timedelta(days=client.expiry_time_days)).timestamp()) * 1000,
            "limitIp": client.limit_ips,
            "enable": client.enable,
        }
        if client.flow:
            client_payload["flow"] = client.flow

        data = await self._request(
            "POST",
            "/panel/api/clients/add",
            json={
                "client": client_payload,
                "inboundIds": inbounds_ids,
            },
        )
        if data["success"] is False:
            logger.error(f"XUI Error while adding client: {data['msg'].replace('\n', '')}")
            raise HTTPException(status_code=503, detail="XUI API unavailable")
        return str(data["success"])

    async def get_client_by_email(self, email: str) -> ClientResponse | None:
        data = await self._request("GET", f"/panel/api/clients/get/{email}")
        if data["success"] is False:
            return None
        inbound_ids = [int(item) for item in data["obj"]["inboundIds"]]
        used_traffic = data["obj"]["usedTraffic"]
        logger.debug(f"XUI client data: {data['obj']['client']}")
        return ClientResponse(
            id=data["obj"]["client"]["id"],
            email=data["obj"]["client"]["email"],
            inbound_ids=inbound_ids,
            used_traffic=used_traffic,
            sub_url=f"{settings.xui.sub_url}/{data['obj']['client']['subId']}",
            sub_id=data["obj"]["client"]["subId"],
            uuid=data["obj"]["client"]["uuid"],
            flow=data["obj"]["client"]["flow"],
            limit_ips=data["obj"]["client"]["limitIp"],
            total_gb=round(data["obj"]["client"]["totalGB"] / (1024**3), 2),
            enable=data["obj"]["client"]["enable"],
            expiry_datetime=datetime.fromtimestamp(data["obj"]["client"]["expiryTime"] / 1000),
            comment=data["obj"]["client"]["comment"],
        )

    async def update_client_by_email(self, email: str, client: UpdateClientRequest) -> None:
        current = await self.get_client_by_email(email)
        if current is None:
            raise HTTPException(status_code=404, detail="Client not found in XUI")

        if client.expiry_time_days is not None:
            expiry_time = int((datetime.now() + timedelta(days=client.expiry_time_days)).timestamp()) * 1000
        else:
            expiry_time = int(current.expiry_datetime.timestamp()) * 1000

        payload: dict[str, str | int | bool | float] = {
            "email": email,
            "enable": current.enable if client.enable is None else client.enable,
            "limitIp": current.limit_ips if client.limit_ips is None else client.limit_ips,
            "comment": current.comment if client.comment is None else client.comment,
            "expiryTime": expiry_time,
            "totalGB": int(current.total_gb * (1024**3)),
            "flow": current.flow,
        }

        data = await self._request("POST", f"/panel/api/clients/update/{email}", json=payload)
        if data["success"] is False:
            logger.error(f"XUI Error while updating client: {data['msg'].replace('\n', '')}")
            raise HTTPException(status_code=503, detail="XUI API unavailable")
        return str(data["success"])

    async def extend_client_subscription(self, email: str, days: int) -> None:
        current = await self.get_client_by_email(email)
        if current is None:
            raise HTTPException(status_code=404, detail="Client not found in XUI")

        expiry = extended_subscription_expiry(current.expiry_datetime, days)
        payload: dict[str, str | int | bool | float] = {
            "email": email,
            "enable": True,
            "limitIp": current.limit_ips,
            "comment": current.comment,
            "expiryTime": int(expiry.timestamp()) * 1000,
            "totalGB": int(current.total_gb * (1024**3)),
            "flow": current.flow,
        }

        data = await self._request("POST", f"/panel/api/clients/update/{email}", json=payload)
        if data["success"] is False:
            logger.error(f"XUI Error while extending client: {data['msg'].replace('\n', '')}")
            raise HTTPException(status_code=503, detail="XUI API unavailable")

    async def reset_client_traffic_by_email(self, email: str) -> None:
        data = await self._request("POST", f"/panel/api/clients/resetTraffic/{email}")
        if data["success"] is False:
            logger.error(f"XUI Error while resetting client traffic: {data['msg'].replace('\n', '')}")
            raise HTTPException(status_code=503, detail="XUI API unavailable")
        return str(data["success"])

    async def delete_client_by_email(self, email: str) -> None:
        data = await self._request("POST", f"/panel/api/clients/del/{email}?keepTraffic=1")
        if data["success"] is False:
            logger.error(f"XUI Error while deleting client: {data['msg'].replace('\n', '')}")
            raise HTTPException(status_code=503, detail="XUI API unavailable")
        return str(data["success"])


async def get_xui_service() -> XuiService:
    return XuiService(
        url=settings.xui.url,
        api_key=settings.xui.api_key,
        timeout=settings.app.request_timeout,
    )
