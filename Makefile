.DEFAULT_GOAL := help

MODE ?= prod
TELEGRAM ?= 1

ifeq ($(MODE),telegram)
  COMPOSE_FILES := -p fastraygram-telegram -f telegram/docker-compose.yml
else ifeq ($(MODE),dev)
  COMPOSE_FILE := deploy/docker-compose.dev.yml
else ifeq ($(MODE),prod)
  COMPOSE_FILE := docker-compose.yml
else
  $(error Unknown MODE=$(MODE). Use prod, dev or telegram)
endif

ifneq ($(MODE),telegram)
COMPOSE_FILES := -f $(COMPOSE_FILE)
ifeq ($(TELEGRAM),1)
  COMPOSE_FILES += -f telegram/docker-compose.yml -f deploy/docker-compose.telegram.yml
else ifneq ($(TELEGRAM),0)
  $(error TELEGRAM must be 0 or 1)
endif
endif

COMPOSE := docker compose --env-file .env --project-directory . $(COMPOSE_FILES)

.PHONY: help env start restart update stop logs

help:
	@echo "FastRayGram"
	@echo "  make env       создать .env из шаблона"
	@echo "  make start     запустить контейнеры с пересборкой"
	@echo "  make restart   остановить, пересобрать и запустить контейнеры"
	@echo "  make update    скачать обновления и перезапустить контейнеры"
	@echo "  make stop      остановить контейнеры"
	@echo "  make logs      показать логи контейнеров"
	@echo "  TELEGRAM=0     запустить проект без Telegram"
	@echo "  MODE=telegram  запустить только Telegram-сервисы"
	@echo "  MODE=dev       режим разработки"

env:
	@test -f .env || cp .env.example .env

start:
	$(COMPOSE) up -d --build --remove-orphans

restart:
	$(COMPOSE) stop
	$(COMPOSE) up -d --build --remove-orphans

update:
	git pull --ff-only
	$(MAKE) restart MODE=$(MODE) TELEGRAM=$(TELEGRAM)

stop:
	$(COMPOSE) stop

logs:
	$(COMPOSE) logs -f --tail=100
