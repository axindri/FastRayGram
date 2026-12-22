# Backend Architecture

Based on the public documentation of [FastAPI Best Architecture](https://github.com/fastapi-practices/fastapi-best-architecture) and its [application structure](https://github.com/fastapi-practices/fastapi-best-architecture/tree/master/backend/app/admin). These guidelines are adapted to FastRayGram, its existing contracts, and its independent background processes. They are stored in the repository and available without additional connections.

## Structure

```text
backend/
  main.py              # FastAPI assembly, lifecycle, and handlers
  app/
    router.py          # router composition, /api prefix, and roles
    accounts/          # accounts, registration codes, profiles
    billing/           # invoices, payments, hosting, and renewals
    notifications/     # messages and subscription reminders
    security/          # challenges, rate limits, Telegram linking
    subscriptions/     # 3x-ui integration and subscription management
    system/            # configuration, monitoring, banners
  common/              # shared Pydantic types, fields, pagination
  core/                # settings, JWT, dependencies, error handling, cache
  database/            # Base, SessionLocal, engine, model registry
  pyproject.toml       # Python dependencies shared with the bot
  uv.lock              # locked dependencies
  Dockerfile           # production API image
  Dockerfile.dev       # development API image
```

Create only the necessary `api/`, `schema/`, `service/`, `crud/`, and `model/` directories within each domain. Name files according to their domain responsibilities. The ASGI entry point is `backend.main:app`, with the repository root as the working directory.

## Layer Responsibilities

- `api` declares routes, accepts Pydantic schemas and FastAPI dependencies, checks access at the transport layer, calls services, and returns DTOs. Keep router composition and shared role dependencies in `app/router.py`. Paths, methods, status codes, `detail`, parameters, and response formats are part of the contract.
- `schema` defines typed input and output models and validation. Use separate schemas for creation, updates, and display. Never return ORM models directly to clients.
- `service` implements use cases, business rules, object-level permissions, integration coordination, model-to-DTO conversion, and transaction boundaries. Access other domains through their services or focused CRUD read methods. A service may call CRUD directly for simple lookups.
- `crud` contains SQLAlchemy queries, filters, sorting, pagination, upserts, and locks. It accepts an `AsyncSession` and returns models, result rows, or scalar values. It must not call services, HTTP clients, or API handlers, or independently commit a transaction.
- `model` contains ORM tables, indexes, constraints, and relationships. The base model lives in `database/base.py`. Register new models in `database/models.py` so the API and workers share the same `metadata`.
- `core` and `common` contain infrastructure and shared primitives. Shared code must not import the API layer. `core/deps.py` connects authentication and session acquisition to services. Other modules import `get_db` from `database/session.py`.

## Implementation

- Use Python 3.13, type hints, async SQLAlchemy 2.x, Pydantic, and the existing `uv.lock`. Reuse existing FastAPI dependencies and service factories.
- Use explicit imports. Consolidate identical SQL queries into focused CRUD methods while preserving filtering, sorting, identity, and pagination. Avoid generic layers or interfaces unless they serve multiple use cases.
- When changing an entity, consider transaction boundaries, repeated calls, concurrent updates, and locks. Design recovery from upstream failures with idempotency in mind. Pay particular attention to payments, JWT rotation, Telegram linking, rate limits, and notification delivery. Use `database/clock.py` for timestamps that need to be consistent with database operations.
- Preserve `HTTPException` behavior and compatible HTTP errors through the existing handlers. Keep tokens, personal data, and keys out of diagnostic messages. Handle provider errors through the shared mechanism in `core/upstream.py`.
- Keep external clients in the relevant service or a separate transport module. Verify timeouts, network error handling, and resource cleanup. Preserve JWT behavior, authorization, and access restrictions during refactoring.
- `payment-worker` runs independently and uses the `/api/admin/invoices/check` API. `bot/main.py` assembles polling and delivery, `bot/client.py` communicates with the Telegram API, `bot/polling.py` handles commands, and `bot/delivery.py` delivers notifications. `bot/subscription.py` runs periodic subscription checks. Keep new background loops outside the FastAPI lifecycle.
- Keep deployed configuration and data compatible with updates through `make update`. When changing paths, verify the Dockerfiles, Compose files, and imports of both workers.

## Verification

- Run `uv run --project backend python -c 'from backend.main import app; import bot.main, bot.subscription; print(len(app.openapi()["paths"]))'` from the repository root. Imports must not connect to external services.
- When changing the architecture, compare OpenAPI and PostgreSQL DDL compiled from the shared `Base.metadata`, including existing indexes and constraints.
- Verify success and error cases for affected operations. Run integration checks against a separate temporary database with mocked external providers, preserving the data of the running application.
