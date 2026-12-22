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
- PostgreSQL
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
| `APP__JWT_SECRET` | Случайный секрет подписи токенов, замените `change-me` |
| `APP__SUPERUSER_TOKEN` | Случайный секретный токен суперпользователя и payment-worker, замените `change-me` |
| `DB__PASSWORD` | Пароль PostgreSQL; задайте тот же пароль при первом запуске базы |
| `XUI__URL` | Полный адрес панели 3X-UI вместе с путём входа |
| `XUI__API_KEY` | API-ключ панели 3X-UI |
| `XUI__SUB_URL` | Базовый URL ссылок подписки 3X-UI |
| `HOSTING__TOKEN` | API-токен хостинга для просмотра серверов и обработки платежей |

Для ссылки на бота в кабинете также задайте `APP__TELEGRAM_BOT_USERNAME` без `@`.

`make env` создаёт `.env` из `.env.example`, только если `.env` ещё отсутствует. Затем запустите приложение:

### Запуск приложения

```bash
make start
```

Откройте `http://<адрес-сервера>/`. Порт по умолчанию — `80`; его можно изменить через `FRONTEND_PORT`.

### Обновление и остановка

```bash
make update    # получить Git-обновление, пересобрать и перезапустить
make restart   # пересобрать и перезапустить текущий код
make stop      # остановить контейнеры
```

### Данные PostgreSQL

PostgreSQL хранит данные в `database/postgres`. Команды остановки и пересборки сохраняют эту папку.

## Отдельный Telegram-сервер

Бот и проверяющий подписки worker запускаются вместе на отдельном сервере. Серверу нужны доступ к Telegram, панели 3X-UI и базе основного приложения.

### Настройка

```bash
make env MODE=bot
```

Заполните в `bot/.env` обязательные параметры:

| Переменная | Что указать |
|---|---|
| `TELEGRAM__BOT_TOKEN` | Токен бота от BotFather |
| `TELEGRAM__BOT_USERNAME` | Имя бота без `@`, соответствующее токену |
| `TELEGRAM__WEB_APP_URL` | Публичный адрес сайта, куда ведёт ссылка привязки |
| `DB__HOST`, `DB__USER`, `DB__PASSWORD`, `DB__DB` | Адрес и учётные данные PostgreSQL основного приложения |
| `XUI__URL`, `XUI__API_KEY`, `XUI__SUB_URL` | Адрес панели, ключ и базовый URL подписок 3X-UI |

### Запуск и логи

После настройки запустите оба процесса:

```bash
make start MODE=bot
```

Логи можно смотреть так:

```bash
docker compose --env-file bot/.env -f bot/docker-compose.yml logs -f --tail=100
```

### Интервалы проверок

Интервалы проверок настраиваются в `bot/.env`:

| Переменная | Назначение |
|---|---|
| `TELEGRAM__NOTIFICATION_CHECK_INTERVAL_SEC` | Пауза между проверками очереди Telegram-уведомлений |
| `SUBSCRIPTION__CHECK_INTERVAL_SEC` | Пауза между полными проходами по пользователям |
| `SUBSCRIPTION__REQUEST_INTERVAL_SEC` | Пауза между успешными запросами срока подписки к 3X-UI |

### Сетевой доступ

Сервер бота должен иметь сетевой доступ к PostgreSQL основного приложения и 3X-UI. Для соединения с PostgreSQL по публичной сети настройте TLS через `DB__SSL_MODE=verify-full` и укажите доверенный CA-файл в `PGSSLROOTCERT`.

## API

Документация API доступна по адресу `/docs`.

## Лицензия

[GPL-3.0](LICENSE)
