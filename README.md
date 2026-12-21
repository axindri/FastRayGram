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
                ↑
         payment-worker

subscription-worker → 3X-UI + PostgreSQL
telegram-bot → Telegram + PostgreSQL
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
| `TELEGRAM__BOT_TOKEN` / `TELEGRAM__BOT_USERNAME` | токен и имя бота без @ |
| `CHECK_INTERVAL_SEC` | интервал проверки оплат |

Полный список: [`.env.example`](.env.example).

## Docs

- [Contributing](CONTRIBUTING.md) — локальный запуск и PR

## License

[GPL-3.0](LICENSE)
