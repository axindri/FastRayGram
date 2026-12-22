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

## Возможности

- Личный кабинет с подпиской, оплатой и ссылками для VPN-клиентов
- Регистрация по одноразовому коду
- Привязка Telegram и доставка уведомлений
- Администрирование пользователей, XUI, счетов и уведомлений
- Автоматическая проверка платежей и продление подписок в 3X-UI

**Стек:** FastAPI · PostgreSQL · React · Docker Compose

## Запуск

Нужен Docker с Compose v2. Для работы приложения также нужны доступная панель 3X-UI и PostgreSQL. Платежи требуют API-токен хостинга.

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

```bash
make start
```

Откройте `http://<адрес-сервера>/`. Порт по умолчанию — `80`; его можно изменить через `FRONTEND_PORT`.

Команды управления:

```bash
make update    # получить Git-обновление, пересобрать и перезапустить
make restart   # пересобрать и перезапустить текущий код
make stop      # остановить контейнеры
```

PostgreSQL хранит данные в `database/postgres`. Команды остановки и пересборки сохраняют эту папку.

## Отдельный Telegram-сервер

Бот и проверяющий подписки worker запускаются вместе на отдельном сервере. Серверу нужны доступ к Telegram, панели 3X-UI и базе основного приложения.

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

После настройки запустите оба процесса:

```bash
make start MODE=bot
```

Логи можно смотреть так:

```bash
docker compose --env-file bot/.env -f bot/docker-compose.yml logs -f --tail=100
```

Интервалы проверок настраиваются в `bot/.env`: `TELEGRAM__NOTIFICATION_CHECK_INTERVAL_SEC`, `SUBSCRIPTION__CHECK_INTERVAL_SEC` и `SUBSCRIPTION__REQUEST_INTERVAL_SEC`.

Если серверы соединены через SSH-туннель, укажите `BOT_NETWORK_MODE=host`, `DB__HOST=127.0.0.1`, `DB__PORT=15432` и `DB__SSL_MODE=disable`. Пример туннеля:

```bash
ssh -NT -L 127.0.0.1:15432:127.0.0.1:5432 user@main-server
```

## API

Документация доступна по адресу `/docs`. Разделы администратора сгруппированы тегами `admin:users`, `admin:invoices`, `admin:registration`, `admin:notifications`, `admin:security`, `admin:banners` и `admin:links`.

## Структура проекта

```text
backend/     FastAPI и Python-зависимости
frontend/    React-приложение
bot/         Telegram-бот и subscription-worker
deploy/      Dev Compose и конфигурация прокси
database/    Данные PostgreSQL
migrations/  Локальные SQL-миграции
```

## Лицензия

[GPL-3.0](LICENSE)
