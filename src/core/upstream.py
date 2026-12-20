from typing import NoReturn

from fastapi import HTTPException
from httpx import HTTPStatusError


def raise_upstream_error(service_name: str, unavailable_detail: str, error: Exception) -> NoReturn:
    if isinstance(error, HTTPStatusError) and error.response.status_code in {401, 403}:
        raise HTTPException(
            status_code=503,
            detail=f"Authorization error with {service_name}",
        ) from error

    raise HTTPException(status_code=503, detail=unavailable_detail) from error
