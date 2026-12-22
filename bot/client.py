import asyncio

import httpx

from backend.core.logger import logger


class BotError(Exception):
    def __init__(self, status: int, retry_after: int = 5, detail: str = ""):
        self.status = status
        self.retry_after = retry_after
        super().__init__(f"{status}: {detail}" if detail else str(status))


async def call(client: httpx.AsyncClient, method: str, **params):
    try:
        response = await client.post(method, json=params, timeout=35 if method == "getUpdates" else 15)
    except httpx.HTTPError as exc:
        raise BotError(503, detail=type(exc).__name__) from None

    try:
        data = response.json()
    except ValueError:
        raise BotError(503, detail=f"Telegram returned HTTP {response.status_code} with a non-JSON response") from None

    if not isinstance(data, dict):
        raise BotError(503, detail=f"Unexpected Telegram response (HTTP {response.status_code})")
    if not data.get("ok"):
        retry_after = data.get("parameters", {}).get("retry_after", 5)
        raise BotError(data.get("error_code", response.status_code), retry_after)
    if "result" not in data:
        raise BotError(503, detail="Telegram response is missing a result")
    return data["result"]


async def wait_for_identity(client: httpx.AsyncClient) -> dict:
    while True:
        try:
            return await call(client, "getMe")
        except BotError as exc:
            delay = max(5, exc.retry_after)
            if exc.status in (401, 403, 404):
                delay = max(30, delay)
            logger.warning("Telegram getMe failed (%s); retry in %ss", exc, delay)
            await asyncio.sleep(delay)
