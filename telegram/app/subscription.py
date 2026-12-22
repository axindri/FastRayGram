import asyncio

from app.api import ApiError, api_client, request
from app.config import settings
from app.logger import logger


async def main() -> None:
    interval = settings.subscription_check_interval_sec
    request_interval = settings.subscription_request_interval_sec
    logger.info("Subscription worker started (check_interval=%ss, request_interval=%ss)", interval, request_interval)
    async with api_client() as api:
        while True:
            try:
                users = await request(api, "GET", "subscription-users")
                for index, user_id in enumerate(users):
                    try:
                        await request(api, "POST", f"subscription-users/{user_id}/check")
                    except ApiError as exc:
                        logger.warning("Could not check subscription reminders for user %s (%s)", user_id, exc)
                    else:
                        if index < len(users) - 1:
                            await asyncio.sleep(request_interval)
            except ApiError as exc:
                logger.warning("Subscription reminder check failed (%s)", exc)
            await asyncio.sleep(interval)


if __name__ == "__main__":
    asyncio.run(main())
