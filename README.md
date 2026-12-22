<p align="center">
  <img src="frontend/public/frg_light.png" alt="Fast Ray Gram" width="160" />
</p>

<h1 align="center">Fast Ray Gram</h1>

<p align="center">
  Self-hosted кабинет и админка для VPN на <strong>3X-UI</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue.svg" alt="License" /></a>
  <img src="https://img.shields.io/badge/python-3.13+-blue.svg" alt="Python" />
  <img src="https://img.shields.io/badge/react-19-61dafb.svg" alt="React" />
</p>

## Features

- Личный кабинет: подписка, deep-link в VPN-клиенты, оплата, вход по ссылке
- Регистрация по одноразовому коду
- Привязка Telegram в профиле и доставка уведомлений
- Админка: пользователи, XUI, счета, уведомления, мониторинг
- Платежи через хостинг-API (Aeza), воркер проверяет оплату и продлевает XUI

**Stack:** FastAPI · PostgreSQL · React · Docker

## Preview

| Admin | Profile |
|:---:|:---:|
| ![Menu](docs/screenshots/menu.png) | ![Profile](docs/screenshots/profile.png) |

## Quick start

Для существующей базы сначала выполните [SQL-миграцию](migrations/20261221_telegram.sql).

**Need:** Docker Compose v2, панель 3X-UI, токен хостинга для платежей.

```bash
git clone <repository-url>
cd FastRayGram
cp .env.example .env
# смените секреты, укажите XUI и HOSTING
make start
```

```bash
make update    # скачать обновление, остановить, пересобрать и запустить
make restart   # остановить, пересобрать и запустить текущий код
make stop      # остановить контейнеры
```

Откройте `http://<server>/` (порт `FRONTEND_PORT`, по умолчанию `80`).

```
Browser → nginx (frontend + /api) → FastAPI → PostgreSQL
payment-worker → FastAPI + PostgreSQL + 3X-UI
bot server → telegram-bot + subscription-worker → Telegram + 3X-UI + PostgreSQL
```

API снаружи только через nginx. Прямой `:8000` слушает `127.0.0.1`. Rate limit на `/api`: **20 r/s** и **300 r/m** с IP → `429` / страница `/too-many-requests`.

## Configuration

| Variable | Purpose |
|---|---|
| `APP__JWT_SECRET` | JWT |
| `APP__SUPERUSER_TOKEN` | суперпользователь + payment-worker |
| `APP__HELP_URL` | кнопка «Помощь» |
| `XUI__URL` / `XUI__SUB_URL` / `XUI__API_KEY` | 3X-UI |
| `HOSTING__TOKEN` / `HOSTING__BASE_URL` | платежи |
| `PAYMENT__*` | цена дня, срок, валюта |
| `DB__*` | PostgreSQL |
| `FRONTEND_PORT` / `APP_PORT` | порты на хосте |
| `APP__TELEGRAM_BOT_USERNAME` | имя бота без @ для ссылки в кабинете |
| `CHECK_INTERVAL_SEC` | интервал проверки оплат |

Полный список: [`.env.example`](.env.example).

## Отдельный Telegram-бот

Бот и уведомлятор подписок запускаются на сервере с доступом к Telegram, 3X-UI и общей PostgreSQL. Для обоих контейнеров используются один `bot/docker-compose.yml` и один `bot/.env`. Скопируйте шаблон и задайте в нём Telegram-токен и имя бота, параметры подключения к базе и 3X-UI, сетевой режим и интервалы.

```bash
cp bot/.env.example bot/.env
# настройте bot/.env
make start MODE=bot
docker compose --env-file bot/.env -f bot/docker-compose.yml logs -f telegram-bot
docker compose --env-file bot/.env -f bot/docker-compose.yml logs -f subscription-worker
```

В корневом `.env` имя бота для ссылки в кабинете задаётся отдельно через `APP__TELEGRAM_BOT_USERNAME`. Параметры Telegram-процесса находятся только в `bot/.env`.

`SUBSCRIPTION__CHECK_INTERVAL_SEC` задаёт паузу между проходами по пользователям. `SUBSCRIPTION__REQUEST_INTERVAL_SEC` задаёт паузу между успешными проверками 3X-UI. Записи об успешно отправленных напоминаниях хранятся в `subscription_reminder_deliveries`.

Для доступа к базе используйте приватную сеть или защищённый туннель с `DB__SSL_MODE=disable`. Если PostgreSQL доступен через публичную сеть, настройте TLS, сертификат и ограничьте доступ к порту IP-адресом сервера бота. Режим `verify-full` требует доверенный CA и совпадение имени хоста с сертификатом.

Если между серверами нет приватной сети и PostgreSQL не настроен для TLS, можно использовать SSH-туннель на сервере бота. Например, для PostgreSQL на порту 5432 на основном сервере:

```bash
ssh -NT -L 127.0.0.1:15432:127.0.0.1:5432 user@main-server
```

В таком случае укажите в `bot/.env` значения `BOT_NETWORK_MODE=host`, `DB__HOST=127.0.0.1`, `DB__PORT=15432` и `DB__SSL_MODE=disable`. Туннель должен оставаться запущенным.

При обновлении основного стека через `make restart` старый контейнер бота будет удалён. На один токен запускайте один экземпляр.

## Project structure

```
backend/     FastAPI, Python dependencies and backend Dockerfiles
frontend/    React application and frontend Dockerfile
bot/         Standalone Telegram services and Compose
deploy/      Development Compose, proxy and worker configuration
database/    Persistent PostgreSQL data
migrations/  Local SQL migrations
docs/        Documentation and contribution guidelines
```

## Docs

- [Contributing](docs/CONTRIBUTING.md) — локальный запуск и PR

## License

[GPL-3.0](LICENSE)
