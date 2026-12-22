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

.PHONY: help update restart stop start build pull start-logs

help:
	@echo "Fast Ray Gram"
	@echo ""
	@echo "  make update      скачать обновления, остановить, пересобрать и запустить"
	@echo "  make restart     остановить, пересобрать и запустить"
	@echo "  make stop        остановить контейнеры"
	@echo "  make start       запустить с пересборкой при необходимости"
	@echo "  make build       пересобрать образы"
	@echo "  make pull        скачать обновления из Git"
	@echo "  make start-logs  запустить с выводом логов в терминал"
	@echo ""
	@echo "Для dev-режима добавьте MODE=dev, для отдельного бота — MODE=bot."

update: pull
	$(MAKE) restart

restart: stop
	$(MAKE) build
	$(COMPOSE) up -d --remove-orphans

stop:
	$(COMPOSE) stop

start:
	$(COMPOSE) up -d --build --remove-orphans

build:
	$(COMPOSE) build --pull

pull:
	git pull --ff-only

start-logs:
	$(COMPOSE) up --build --remove-orphans
