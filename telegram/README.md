# FastRayGram Telegram

Самостоятельные Telegram-сервисы с собственными Docker Compose и зависимостями. При запуске из корня FastRayGram они получают настройки из общего `.env` и подключаются к backend по внутренней сети Docker. Для отдельного запуска нужен доступ к Telegram API и публичному HTTPS-адресу FastRayGram.

## Настройка

Выполните `make env` в корне репозитория и заполните Telegram-параметры в корневом `.env`.

| Переменная | Назначение |
|---|---|
| `TELEGRAM__BOT_TOKEN` | Токен BotFather |
| `APP__TELEGRAM_BOT_USERNAME` | Имя бота без @, совпадающее с настройками основного приложения |
| `WEBSITE_URL` | Публичный адрес FastRayGram, используется для API и ссылок |
| `APP__TELEGRAM_SERVICE_TOKEN` | Сервисный токен, совпадающий с настройками основного приложения |

При общем запуске Compose обращается к `http://app:8000`, а в режиме `MODE=telegram` использует `WEBSITE_URL`.

## Интервалы

| Переменная | По умолчанию |
|---|---|
| `TELEGRAM__NOTIFICATION_CHECK_INTERVAL_SEC` | 60 секунд |
| `SUBSCRIPTION__CHECK_INTERVAL_SEC` | 60 секунд между проходами |
| `SUBSCRIPTION__REQUEST_INTERVAL_SEC` | 2 секунды между успешными проверками |
| `API__TIMEOUT_SEC` | 60 секунд |

## Управление

Для отдельного запуска основное приложение запускается с флагом `TELEGRAM=0`. Все команды Telegram выполняются из корня репозитория на отдельном сервере:

```bash
make start MODE=telegram
make logs MODE=telegram
make update MODE=telegram
make restart MODE=telegram
make stop MODE=telegram
```

## Сервисы

- `telegram-bot` обрабатывает команды и доставляет уведомления.
- `subscription-worker` запрашивает список пользователей и последовательно вызывает API проверки подписки.
