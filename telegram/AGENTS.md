# Standalone Telegram Services

- This project has its own Python dependencies, lockfile, Dockerfile, and Compose file. Use the root `.env` for all deployment modes.
- The root Makefile includes the services by default through `telegram/docker-compose.yml` and `deploy/docker-compose.telegram.yml`. Use `TELEGRAM=0` for the core stack and `MODE=telegram` to deploy only the Telegram services. Both launch paths use the `app` Python package.
- Use HTTP APIs for all backend operations. Never import backend modules or connect directly to PostgreSQL or 3X-UI.
- Preserve startup message filtering, single-use challenges, delivery timestamps, permanent failure handling, and reminder deduplication.
- Keep tokens and private data out of logs, images, and environment templates. Use the dedicated service token only for Telegram integration endpoints.
