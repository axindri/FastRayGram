# FastRayGram Project Guidelines

## Scope

- Backend and Python architecture rules are defined in [`backend/AGENTS.md`](backend/AGENTS.md). Telegram service rules are defined in [`telegram/AGENTS.md`](telegram/AGENTS.md).
- Frontend rules are defined in [`frontend/AGENTS.md`](frontend/AGENTS.md). Apply its shadcn/ui and Web Interface Guidelines before modifying the interface.
- When changing an end-to-end workflow, such as payments or Telegram linking, review the relevant backend, frontend, and background process domains.

## Repository Layout

- `backend/` contains the FastAPI package, its Python dependency manifest and lockfile, and backend Dockerfiles.
- `frontend/` contains the React application, its Node.js dependencies, production Dockerfile, and generated `dist/` output.
- `telegram/` contains independent Telegram services with their own dependencies, configuration model, Dockerfile, and Compose file.
- `deploy/` contains the development Compose configuration, nginx and PostgreSQL configuration, and payment worker script.
- `docs/` contains documentation and contributing guidelines. `database/postgres/` contains persistent PostgreSQL data. Keep the root `docker-compose.yml`, `.env`, and `Makefile` as the deployment entry points.

## General Conventions

- Preserve the public API contract, existing roles, and stored data unless the task requires changes to them.
- Application and Telegram configuration comes from the root `.env`. Update the root `.env.example` when adding settings. Keep real secrets out of Git and logs.
- The primary commands are `make start`, `make restart`, `make update`, and `make stop`. Telegram runs by default through the Compose overlay. Use `TELEGRAM=0` to run the core stack separately and `MODE=telegram` for a standalone Telegram deployment. Preserve PostgreSQL data when stopping or rebuilding containers. Never use `down -v`.
- For database changes, prepare an SQL migration for the existing PostgreSQL database in `migrations/` and account for data from the previous schema. This directory is excluded from Git by project convention.
- Verify the actual entry points. For Python changes, use `uv run --project backend` from the repository root to start `backend.main:app` and import the affected workers. For TypeScript changes, run `npm run build` and `npm run lint` from `frontend/`. Review DDL when changing the schema and compare OpenAPI before and after API refactoring.
