import httpx

from app.config import settings


class ApiError(Exception):
    def __init__(self, status: int):
        self.status = status
        super().__init__(f"HTTP {status}")


def api_client() -> httpx.AsyncClient:
    token = settings.api_token.get_secret_value().strip()
    if not token or not settings.website_url.strip():
        raise SystemExit("Set APP__TELEGRAM_SERVICE_TOKEN and WEBSITE_URL in .env")
    return httpx.AsyncClient(
        base_url=settings.api_url,
        headers={"Authorization": f"Bearer {token}"},
        timeout=settings.api_timeout_sec,
    )


async def request(client: httpx.AsyncClient, method: str, path: str, **kwargs):
    try:
        response = await client.request(method, path, **kwargs)
        response.raise_for_status()
        if response.status_code == 204:
            return None
        return response.json()
    except httpx.HTTPStatusError as exc:
        raise ApiError(exc.response.status_code) from None
    except (httpx.RequestError, ValueError):
        raise ApiError(503) from None
