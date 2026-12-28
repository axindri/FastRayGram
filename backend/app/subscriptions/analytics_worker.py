import asyncio

from backend.app.subscriptions.analytics import collect

if __name__ == "__main__":
    asyncio.run(collect())
