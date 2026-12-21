# Standalone Telegram Processes

Follow [`src/AGENTS.md`](../src/AGENTS.md). Command handling and notification delivery are separated into `polling.py` and `delivery.py`. The Telegram API client is in `client.py`. Use the backend domain CRUD queries, shared data models, and `SessionLocal`.

- The two independent services start through `make start MODE=bot`. Polling intervals and Telegram settings are configured in `bot/.env`.
- Preserve message handling only for messages received after bot startup, attempt limits, single-use challenges, successful delivery timestamps, termination of retries for permanent delivery failures, and prevention of duplicate reminders.
- Update `bot/Dockerfile` when adding modules. Keep secrets out of container images and the repository.
