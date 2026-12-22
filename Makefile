.DEFAULT_GOAL := help

MODE ?= prod

ifeq ($(MODE),dev)
  COMPOSE_FILE := deploy/docker-compose.dev.yml
  COMPOSE_PROJECT_DIR := --project-directory .
else ifeq ($(MODE),bot)
  COMPOSE_FILE := bot/docker-compose.yml
  COMPOSE_ENV := --env-file bot/.env
else
  COMPOSE_FILE := docker-compose.yml
endif

COMPOSE := docker compose $(COMPOSE_PROJECT_DIR) $(COMPOSE_ENV) -f $(COMPOSE_FILE)

.PHONY: help env start restart update stop

help:
	@echo "FastRayGram"
	@echo "  make env       создать .env из .env.example, если его ещё нет"
	@echo "  make start     запустить контейнеры с пересборкой"
	@echo "  make restart   остановить, пересобрать и запустить контейнеры"
	@echo "  make update    скачать обновления и перезапустить контейнеры"
	@echo "  make stop      остановить контейнеры"
	@echo "  MODE=dev или MODE=bot можно добавить к команде"

env:
ifeq ($(MODE),bot)
	@test -f bot/.env || cp bot/.env.example bot/.env
else
	@test -f .env || cp .env.example .env
endif

start:
	$(COMPOSE) up -d --build --remove-orphans

restart:
	$(COMPOSE) stop
	$(COMPOSE) up -d --build --remove-orphans

update:
	git pull --ff-only
	$(MAKE) restart MODE=$(MODE)

stop:
	$(COMPOSE) stop
