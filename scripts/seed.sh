#!/usr/bin/env bash
# Popula a API com eventos de exemplo pelo POST /events.
#   - 16 válidos: 3 pessoas (dev-123, dev-456, dev-789), as 3 ferramentas, novembro e dezembro de 2026
#   - 3 inválidos: a API deve recusar com 400 e listar os erros
#
# Uso (com a API no ar):   ./scripts/seed.sh
# Outra URL:               API_URL=http://localhost:8080 ./scripts/seed.sh
set -euo pipefail

API="${API_URL:-http://localhost:8080}"
falhas=0

# enviar <status esperado> <json>
enviar() {
  local esperado="$1" corpo="$2" resposta status
  resposta=$(curl -s -w $'\n%{http_code}' -X POST "$API/events" -H 'Content-Type: application/json' -d "$corpo")
  status="${resposta##*$'\n'}"
  if [ "$status" = "$esperado" ]; then
    echo "  ok  $status"
  else
    echo "  ERRO: esperado $esperado, veio $status -> ${resposta%$'\n'*}"
    falhas=$((falhas + 1))
  fi
}

# evento <n> <developer> <ferramenta> <quantidade> <custo> <timestamp>
evento() {
  local id
  id=$(printf '00000000-0000-4000-8000-%012d' "$1")
  enviar 201 "{\"event_id\":\"$id\",\"developer_id\":\"$2\",\"tool\":\"$3\",\"quantity\":$4,\"cost_usd\":$5,\"timestamp\":\"$6\"}"
}

if ! curl -s -o /dev/null "$API/health"; then
  echo "A API não respondeu em $API. Suba com 'docker compose up' antes de rodar o seed."
  exit 1
fi

echo "Eventos válidos (esperado 201):"
evento 1  dev-123 devin   2.5   5.63  2026-12-22T14:05:00Z
evento 2  dev-123 copilot 42    1.68  2026-12-20T09:40:00Z
evento 3  dev-123 bedrock 18500 7.03  2026-12-18T16:20:00Z
evento 4  dev-123 devin   12.5  28.13 2026-12-15T10:30:00Z
evento 5  dev-123 copilot 15    0.60  2026-12-15T09:12:00Z
evento 6  dev-123 bedrock 42000 15.96 2026-12-10T11:00:00Z
evento 7  dev-123 copilot 88    3.52  2026-12-03T13:45:00Z
evento 8  dev-123 devin   6     13.50 2026-11-28T17:10:00Z
evento 9  dev-123 bedrock 25000 9.50  2026-11-21T08:30:00Z
evento 10 dev-123 copilot 60    2.40  2026-11-14T15:00:00Z
evento 11 dev-456 copilot 120   4.80  2026-12-21T10:00:00Z
evento 12 dev-456 bedrock 64000 24.32 2026-12-11T14:30:00Z
evento 13 dev-456 devin   3.5   7.88  2026-11-30T09:15:00Z
evento 14 dev-456 copilot 35    1.40  2026-11-18T16:45:00Z
evento 15 dev-789 devin   8     18.00 2026-11-25T11:20:00Z
evento 16 dev-789 bedrock 12000 4.56  2026-11-09T10:05:00Z

echo "Eventos inválidos (esperado 400):"
# ferramenta que não existe
enviar 400 '{"event_id":"00000000-0000-4000-8000-000000000901","developer_id":"dev-123","tool":"chatgpt","quantity":1,"cost_usd":1,"timestamp":"2026-12-01T10:00:00Z"}'
# quantidade zero e custo negativo
enviar 400 '{"event_id":"00000000-0000-4000-8000-000000000902","developer_id":"dev-123","tool":"devin","quantity":0,"cost_usd":-5,"timestamp":"2026-12-01T10:00:00Z"}'
# event_id que não é UUID, sem developer_id e data no futuro
enviar 400 '{"event_id":"abc","tool":"copilot","quantity":3,"cost_usd":0.12,"timestamp":"2099-01-01T00:00:00Z"}'

if [ "$falhas" -gt 0 ]; then
  echo "$falhas envio(s) com resultado inesperado."
  exit 1
fi
echo "Pronto: 16 eventos gravados e 3 recusados como esperado."
