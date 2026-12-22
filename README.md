<p align="center">
  <img src="frontend/public/frg_light.png" alt="Fast Ray Gram" width="160" />
</p>

<h1 align="center">Fast Ray Gram</h1>

<p align="center">
  Self-hosted кабинет и админка для VPN на <strong>3X-UI</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg" alt="License: GPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/Python-3.13+-3776AB?logo=python&logoColor=white" alt="Python 3.13+" />
  <img src="https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 17" />
  <a href="https://github.com/axindri/FastRayGram/stargazers"><img src="https://img.shields.io/github/stars/axindri/FastRayGram?style=flat" alt="GitHub stars" /></a>
</p>

## Возможности

- Личный кабинет с подпиской, оплатой и ссылками для VPN-клиентов
- Регистрация по одноразовому коду
- Привязка Telegram и доставка уведомлений
- Администрирование пользователей, XUI, счетов и уведомлений
- Автоматическая проверка платежей и продление подписок в 3X-UI

**Стек:** FastAPI · PostgreSQL · React · Docker Compose

## Запуск

### Требования

- Docker с Compose v2
- Доступная панель 3X-UI
- API-токен хостинга для платежей

### Настройка

```bash
git clone <repository-url>
cd FastRayGram
make env
```

Перед запуском откройте `.env` и заполните обязательные параметры:

| Переменная | Что указать |
|---|---|
| `APP__JWT_SECRET` | Случайный секрет подписи токенов |
| `APP__SUPERUSER_TOKEN` | Случайный секретный токен суперпользователя и payment-worker |
| `DB__PASSWORD` | Обязательный пароль PostgreSQL; задайте тот же пароль при первом запуске базы |
| `XUI__URL` | Полный адрес панели 3X-UI вместе с путём входа |
| `XUI__API_KEY` | API-ключ панели 3X-UI |
| `XUI__SUB_URL` | Базовый URL ссылок подписки 3X-UI |
| `HOSTING__TOKEN` | API-токен хостинга для просмотра серверов и обработки платежей |
| `HOSTING__BASE_URL` | Базовый URL API хостинга; замените `http://localhost` на адрес API хостера |
| `HOSTING__SERVERS_URL` | URL страницы серверов хостинга; замените `http://localhost` на реальный адрес |

`APP__BOOSTY_URL` — необязательная ссылка на Boosty. Сейчас она оставлена пустой.

### Настройки Telegram

Заполните эти параметры в том же `.env`, если используете Telegram:

| Переменная | Что указать |
|---|---|
| `APP__TELEGRAM_BOT_USERNAME` | Имя бота без `@` |
| `APP__TELEGRAM_SERVICE_TOKEN` | Отдельный случайный токен доступа к Telegram API приложения |
| `TELEGRAM__BOT_TOKEN` | Токен BotFather |
| `WEBSITE_URL` | Публичный адрес сайта для ссылок и отдельного запуска Telegram |

При запуске без Telegram эти параметры можно оставить пустыми. Если Telegram размещён на другом сервере, имя бота и сервисный токен должны совпадать на обоих серверах.

### Значения по умолчанию

Если необязательные переменные не заданы, используются эти значения:

| Параметр | Значение по умолчанию |
|---|---|
| Порт сайта (`FRONTEND_PORT`) | `80` |
| Порт API на хосте (`APP_PORT`) | `8000`, доступен только локально |
| PostgreSQL: пользователь, база, порт | `fastraygram`, `fastraygram`, `5432` |
| Интервал payment-worker (`CHECK_INTERVAL_SEC`) | `30` секунд |
| Цена дня подписки | `5` единиц валюты |
| Срок оплаты | от `30` до `90` дней |
| Валюта | `EUR` |
| Таймаут запросов API | `10` секунд |
| Flow 3X-UI по умолчанию | `xtls-rprx-vision` |

`make env` создаёт корневой `.env` из `.env.example`, если файл ещё отсутствует.

### Запуск приложения

```bash
make start
```

По умолчанию запускаются backend, frontend, PostgreSQL, payment-worker и оба Telegram-сервиса.

Для развёртывания без Telegram используйте флаг `TELEGRAM=0`:

```bash
make start TELEGRAM=0
```

Откройте `http://<адрес-сервера>/`. Порт по умолчанию — `80`; его можно изменить через `FRONTEND_PORT`.

### Обновление и остановка

```bash
make update    # получить Git-обновление, пересобрать и перезапустить
make restart   # пересобрать и перезапустить текущий код
make stop      # остановить контейнеры
```

При отдельном размещении Telegram добавляйте `TELEGRAM=0` также к командам `update`, `restart` и `stop` основного проекта.

### Данные PostgreSQL

PostgreSQL хранит данные в `database/postgres`. Команды остановки и пересборки сохраняют эту папку.

## Telegram

Telegram — самостоятельный проект в [`telegram/`](telegram/README.md). При общем запуске он получает настройки из корневого `.env` и обращается к backend по внутренней сети Docker.

### Запуск на отдельном сервере

Запустите основной проект с `TELEGRAM=0`. На отдельном сервере клонируйте репозиторий, выполните `make env` и заполните только Telegram-параметры в корневом `.env`. URL сайта должен вести на основной сервер.

```bash
make start MODE=telegram
make logs MODE=telegram
```

Для обновления, перезапуска и остановки Telegram используйте тот же режим:

```bash
make update MODE=telegram
make restart MODE=telegram
make stop MODE=telegram
```

### Обновление существующей установки

Остановите прежние сервисы из каталога `bot/` на Telegram-сервере перед обновлением. В существующей базе основного приложения выполните SQL:

```sql
ALTER TABLE notifications
    DROP COLUMN IF EXISTS telegram_delivery_token,
    DROP COLUMN IF EXISTS telegram_delivery_until;
```

Перенесите настройки из прежнего `telegram/.env` в корневой `.env`. Для имени бота используйте `APP__TELEGRAM_BOT_USERNAME`, для сервисного токена — `APP__TELEGRAM_SERVICE_TOKEN`. Отдельный сервер должен использовать те же значения. Сначала обновите backend, затем запустите Telegram.

## API

Документация API доступна по адресу `/docs`.

## Лицензия

[GPL-3.0](LICENSE)
