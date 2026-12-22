# Standalone Telegram Processes

Follow [`backend/AGENTS.md`](../backend/AGENTS.md). Command handling and notification delivery are separated into `polling.py` and `delivery.py`. The Telegram API client is in `client.py`. Use the backend domain CRUD queries, shared data models, and `SessionLocal`. Python dependencies are shared through `backend/pyproject.toml` and `backend/uv.lock`.

- The two independent services start through `make start MODE=bot`. Polling intervals and Telegram settings are configured in `bot/.env`.
- Preserve message handling only for messages received after bot startup, attempt limits, single-use challenges, successful delivery timestamps, termination of retries for permanent delivery failures, and prevention of duplicate reminders.
- The bot Dockerfile copies Python modules from `bot/` and the shared `backend/` package. Review build paths when adding directories. Keep secrets out of container images and the repository.
