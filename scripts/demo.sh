#!/bin/sh
# Chamadas prontas para a demonstração. Usado pelo Makefile (make demo, make evento-invalido…),
# mas também roda sozinho:  sh scripts/demo.sh <comando> [developer_id] [mês ou limite]
#
# Cada chamada mostra o que foi enviado, o status HTTP e o JSON da resposta.
set -eu

API="${API_URL:-http://localhost:8080}"
DEV="${2:-dev-123}"

# chamar MÉTODO CAMINHO [JSON]
chamar() {
  echo ""
  echo "→ $1 $2"
  [ -n "${3:-}" ] && echo "  corpo: $3"
  if [ -n "${3:-}" ]; then
    resposta=$(curl -s -w '\n%{http_code}' -X "$1" "$API$2" -H "Content-Type: application/json" -d "$3") || true
  else
    resposta=$(curl -s -w '\n%{http_code}' -X "$1" "$API$2") || true
  fi
  status=$(printf '%s' "$resposta" | tail -n 1)
  corpo=$(printf '%s' "$resposta" | sed '$d')
  if [ "$status" = "000" ]; then
    echo "← sem resposta: a API está no ar? (make up)"
  else
    echo "← $status  $corpo"
  fi
}

# UUID v4 novo, para cada evento válido ser um evento diferente
novo_uuid() {
  od -An -tx1 -N16 /dev/urandom | tr -d ' \n' |
    sed -E 's/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/\1-\2-4\3-8\4-\5/'
}

agora() { date -u +%Y-%m-%dT%H:%M:%SZ; }

case "${1:-ajuda}" in
  health)
    chamar GET /health ;;

  evento)  # 201: evento válido, com event_id novo e horário de agora
    chamar POST /events "{\"event_id\":\"$(novo_uuid)\",\"developer_id\":\"$DEV\",\"tool\":\"copilot\",\"quantity\":10,\"cost_usd\":0.40,\"timestamp\":\"$(agora)\"}" ;;

  evento-invalido)  # 400 com os 6 erros juntos
    chamar POST /events '{"event_id":"abc","tool":"chatgpt","quantity":0,"cost_usd":-1,"timestamp":"2030-01-01T00:00:00Z"}' ;;

  evento-repetido)  # 409: o event_id do evento 1 do seed
    chamar POST /events "{\"event_id\":\"00000000-0000-4000-8000-000000000001\",\"developer_id\":\"dev-123\",\"tool\":\"devin\",\"quantity\":1,\"cost_usd\":1,\"timestamp\":\"2026-12-22T14:05:00Z\"}" ;;

  json-quebrado)  # 400 INVALID_JSON
    chamar POST /events '{"event_id": ' ;;

  mes-invalido)  # 400 com o campo month
    chamar GET "/developers/$DEV/summary?month=abc" ;;

  sem-dados)  # 404 NO_DATA
    chamar GET /developers/ninguem/summary ;;

  rota-inexistente)  # 404 ROUTE_NOT_FOUND
    chamar GET /pagina-que-nao-existe ;;

  resumo)  # 200: resumo do mês (padrão: mês atual)
    if [ -n "${3:-}" ]; then chamar GET "/developers/$DEV/summary?month=$3"; else chamar GET "/developers/$DEV/summary"; fi ;;

  eventos)  # 200: eventos mais recentes (padrão: 5)
    chamar GET "/developers/$DEV/events?limit=${3:-5}" ;;

  requisicoes)  # 200: as últimas requisições que a API respondeu (status e código de erro)
    chamar GET "/request-logs?limit=${3:-10}" ;;

  erros)  # todos os erros, um atrás do outro
    for c in evento-invalido json-quebrado evento-repetido mes-invalido sem-dados rota-inexistente; do
      "$0" "$c" "$DEV"
    done ;;

  demo)  # o roteiro da apresentação
    echo "== 1. A API está no ar e falando com o DynamoDB"
    "$0" health
    echo ""
    echo "== 2. Um evento válido entra (201)"
    "$0" evento "$DEV"
    echo ""
    echo "== 3. E aparece no resumo do mês (e na tela de Consumo: http://localhost:4200)"
    "$0" resumo "$DEV"
    echo ""
    echo "== 4. Um evento inválido recebe 400 com todos os erros"
    "$0" evento-invalido ;;

  *)
    echo "Uso: sh scripts/demo.sh <comando> [developer_id] [mês ou limite]"
    echo "Comandos: health evento evento-invalido evento-repetido json-quebrado mes-invalido"
    echo "          sem-dados rota-inexistente resumo eventos requisicoes erros demo" ;;
esac
