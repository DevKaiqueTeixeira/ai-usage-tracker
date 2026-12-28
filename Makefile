# Atalhos para o dia a dia. Rode `make` (ou `make help`) para ver a lista.
# No Windows, o make não vem instalado: use `winget install ezwinports.make` (depois abra um terminal novo)
# Sem ele, cada comando abaixo também funciona colado direto no terminal.

GO ?= go

.DEFAULT_GOAL := help
# Usados pelos comandos de demonstração: make resumo DEV=dev-456 MES=2026-11
DEV ?= dev-123
MES ?=
LIMITE ?=

.PHONY: help up down logs reset seed test test-api test-front test-integracao build ps \
	demo health evento evento-invalido evento-repetido json-quebrado mes-invalido sem-dados \
	rota-inexistente erros resumo eventos requisicoes

help: ## Mostra os comandos
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  make %-18s %s\n", $$1, $$2}'

# ---------- Rodar ----------

up: ## Sobe tudo (LocalStack, API, front, seed e dynamo-ui) em segundo plano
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

# ---------- Testes ----------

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

# ---------- Demonstração (precisa da API no ar: make up) ----------
# Cada comando mostra o que foi enviado, o status HTTP e a resposta. Estão em scripts/demo.sh.

demo: ## Roteiro da apresentação: health, evento válido (201), resumo e evento inválido (400)
	sh scripts/demo.sh demo $(DEV)

health: ## GET /health
	sh scripts/demo.sh health

evento: ## Envia um evento válido, com event_id novo (201)
	sh scripts/demo.sh evento $(DEV)

evento-invalido: ## Envia um evento com 6 erros (400 com todos)
	sh scripts/demo.sh evento-invalido

evento-repetido: ## Reenvia um event_id do seed (409)
	sh scripts/demo.sh evento-repetido

json-quebrado: ## Envia um corpo que não é JSON (400 INVALID_JSON)
	sh scripts/demo.sh json-quebrado

mes-invalido: ## Resumo com month=abc (400)
	sh scripts/demo.sh mes-invalido $(DEV)

sem-dados: ## Resumo de quem não tem eventos (404)
	sh scripts/demo.sh sem-dados

rota-inexistente: ## Endereço que a API não tem (404 ROUTE_NOT_FOUND)
	sh scripts/demo.sh rota-inexistente

erros: ## Todos os erros acima, um atrás do outro
	sh scripts/demo.sh erros $(DEV)

resumo: ## Resumo do mês (make resumo DEV=dev-456 MES=2026-11)
	sh scripts/demo.sh resumo $(DEV) $(MES)

eventos: ## Eventos mais recentes (make eventos DEV=dev-123 LIMITE=5)
	sh scripts/demo.sh eventos $(DEV) $(LIMITE)

requisicoes: ## Últimas requisições que a API respondeu, com status e código de erro
	sh scripts/demo.sh requisicoes $(DEV) $(LIMITE)
