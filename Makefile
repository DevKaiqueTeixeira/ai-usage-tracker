# Atalhos para o dia a dia. Rode `make` (ou `make help`) para ver a lista.
# No Windows, o make vem com o Git Bash ou com `winget install ezwinports.make`;
# sem ele, cada comando abaixo também funciona colado direto no terminal.

GO ?= go

.DEFAULT_GOAL := help
.PHONY: help up down logs reset seed test test-api test-front test-integracao build ps

help: ## Mostra os comandos
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  make %-16s %s\n", $$1, $$2}'

up: ## Sobe tudo (LocalStack, API, front, seed, dynamo-ui e Swagger) em segundo plano
	docker compose up --build -d

down: ## Derruba tudo (os dados do LocalStack somem)
	docker compose down

ps: ## Mostra os containers e a situação de cada um
	docker compose ps

logs: ## Acompanha os logs em JSON da API (Ctrl+C para sair)
	docker compose logs -f api

reset: ## Zera o banco e grava os dados de exemplo de novo
	docker compose restart localstack
	docker compose up -d --force-recreate seed

seed: ## Roda o seed de novo contra a API no ar (eventos repetidos voltam 409)
	sh scripts/seed.sh

test: test-api test-front ## Roda os testes unitários da API e do front

test-api: ## Testes da API em Go
	cd api && $(GO) vet ./... && $(GO) test ./...

test-front: ## Testes do Angular (Chrome sem janela)
	cd frontend && npx ng test --watch=false --browsers=ChromeHeadless

test-integracao: ## Testes de integração do DynamoDB (precisa do LocalStack no ar)
	cd api && DYNAMODB_ENDPOINT=http://localhost:4566 $(GO) test ./internal/adapters/dynamo/ -v

build: ## Compila a API e o front sem Docker
	cd api && $(GO) build ./...
	cd frontend && npx ng build
