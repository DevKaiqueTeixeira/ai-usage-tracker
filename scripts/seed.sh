#!/bin/sh
# Popula a API com dados de exemplo, sempre pela própria API (nada vai direto ao banco):
#   - 16 eventos válidos via POST /events: 3 pessoas (dev-123, dev-456, dev-789),
#     as 3 ferramentas, novembro e dezembro de 2026
#   - 3 eventos inválidos: a API recusa com 400 e lista os erros
#   - 1 evento repetido: a API recusa com 409 (event_id já registrado)
#   - 1 log por evento via POST /logs (o "prompt" que gerou o consumo), mais 3 falhas da IA
#
# Roda sozinho no `docker compose up` (serviço "seed"). Também dá para rodar à mão:
#   ./scripts/seed.sh                                  (com a API no ar)
#   API_URL=http://localhost:8080 ./scripts/seed.sh
#
# Pode rodar mais de uma vez: evento que já existe volta 409 e conta como ok, e os
# logs só são gravados se ainda não houver nenhum. Escrito em sh puro (sem bash),
# para rodar na imagem pequena do curl e no Git Bash.
set -eu

API="${API_URL:-http://localhost:8080}"
falhas=0
corpo_resposta=$(mktemp)
trap 'rm -f "$corpo_resposta"' EXIT

# Espera a API responder (no compose, ela pode ainda estar subindo).
tentativas=0
until curl -sf -o /dev/null "$API/health"; do
  tentativas=$((tentativas + 1))
  if [ "$tentativas" -ge 30 ]; then
    echo "A API não respondeu em $API. Suba com 'docker compose up' antes de rodar o seed."
    exit 1
  fi
  sleep 2
done

# Já tem logs? Então o seed rodou antes: não grava os logs de novo (eles não têm ID fixo).
gravar_logs=sim
if curl -s "$API/logs?limit=1" | grep -q '"log_id"'; then
  gravar_logs=nao
fi

# enviar <caminho> <json> <status aceitos, ex.: "201 409"> <descrição>
enviar() {
  status=$(curl -s -o "$corpo_resposta" -w '%{http_code}' -X POST "$API$1" -H 'Content-Type: application/json' -d "$2")
  for aceito in $3; do
    if [ "$status" = "$aceito" ]; then
      echo "  ok  $status  $4"
      return 0
    fi
  done
  echo "  ERRO: esperado $3, veio $status ($4) -> $(cat "$corpo_resposta")"
  falhas=$((falhas + 1))
}

# unidade <ferramenta>
unidade() {
  case "$1" in
    devin) echo "ACUs" ;;
    copilot) echo "requisições" ;;
    bedrock) echo "tokens" ;;
  esac
}

# evento <n> <developer> <ferramenta> <quantidade> <custo> <timestamp> <ia> <nível> <prompt>
# Grava o evento e o log da mensagem que o gerou, ligados pelo event_id.
evento() {
  id=$(printf '00000000-0000-4000-8000-%012d' "$1")
  enviar /events "{\"event_id\":\"$id\",\"developer_id\":\"$2\",\"tool\":\"$3\",\"quantity\":$4,\"cost_usd\":$5,\"timestamp\":\"$6\"}" \
    "201 409" "evento $1 ($2, $3)"
  if [ "$gravar_logs" = sim ]; then
    enviar /logs "{\"developer_id\":\"$2\",\"ai\":\"$7\",\"level\":\"$8\",\"prompt\":\"$9\",\"status\":\"success\",\"tool\":\"$3\",\"quantity\":$4,\"unit\":\"$(unidade "$3")\",\"cost_usd\":$5,\"event_id\":\"$id\",\"timestamp\":\"$6\"}" \
      "201" "log do evento $1"
  fi
}

# falha <developer> <ia> <nível> <timestamp> <prompt>: a IA não respondeu, então só há log, sem custo
falha() {
  if [ "$gravar_logs" = sim ]; then
    enviar /logs "{\"developer_id\":\"$1\",\"ai\":\"$2\",\"level\":\"$3\",\"prompt\":\"$5\",\"status\":\"error\",\"quantity\":0,\"cost_usd\":0,\"timestamp\":\"$4\"}" \
      "201" "falha da IA ($1)"
  fi
}

echo "Eventos válidos e seus logs (esperado 201; 409 se o seed já rodou):"
evento 1  dev-123 devin   2.5   5.63  2026-12-22T14:05:00Z Devin  medio "Crie o endpoint GET /developers/{id}/summary em Go"
evento 2  dev-123 copilot 42    1.68  2026-12-20T09:40:00Z GPT    medio "Complete os testes do service de eventos"
evento 3  dev-123 bedrock 18500 7.03  2026-12-18T16:20:00Z Claude alto  "Explique a modelagem do DynamoDB com chave de ordenação"
evento 4  dev-123 devin   12.5  28.13 2026-12-15T10:30:00Z Devin  alto  "Configure o docker compose com LocalStack, API e frontend"
evento 5  dev-123 copilot 15    0.60  2026-12-15T09:12:00Z GPT    baixo "Sugira nomes para as variáveis do resumo mensal"
evento 6  dev-123 bedrock 42000 15.96 2026-12-10T11:00:00Z Gemini alto  "Revise a arquitetura hexagonal da API"
evento 7  dev-123 copilot 88    3.52  2026-12-03T13:45:00Z GPT    alto  "Gere o componente Angular da tabela por ferramenta"
evento 8  dev-123 devin   6     13.50 2026-11-28T17:10:00Z Devin  medio "Escreva o script de seed com eventos de exemplo"
evento 9  dev-123 bedrock 25000 9.50  2026-11-21T08:30:00Z Claude medio "Como validar um UUID em Go?"
evento 10 dev-123 copilot 60    2.40  2026-11-14T15:00:00Z GPT    medio "Ajuste o CSS da tela de consumo"
evento 11 dev-456 copilot 120   4.80  2026-12-21T10:00:00Z GPT    alto  "Refatore o service de programadores"
evento 12 dev-456 bedrock 64000 24.32 2026-12-11T14:30:00Z Claude alto  "Documente a API em OpenAPI"
evento 13 dev-456 devin   3.5   7.88  2026-11-30T09:15:00Z Devin  medio "Crie a pipeline de CI no GitHub Actions"
evento 14 dev-456 copilot 35    1.40  2026-11-18T16:45:00Z GPT    baixo "Explique o que é CORS"
evento 15 dev-789 devin   8     18.00 2026-11-25T11:20:00Z Devin  alto  "Implemente o graceful shutdown da API"
evento 16 dev-789 bedrock 12000 4.56  2026-11-09T10:05:00Z Gemini medio "Resuma a documentação do LocalStack"

echo "Falhas da IA (só log, sem custo):"
falha dev-123 GPT    medio 2026-12-19T11:00:00Z "Gere um teste para o 404 do resumo"
falha dev-456 Claude alto  2026-12-12T15:10:00Z "Compare DynamoDB e PostgreSQL para este caso"
falha dev-012 Gemini baixo 2026-12-23T09:30:00Z "Primeiro acesso: o que é o AI Usage Tracker?"

echo "Eventos inválidos (esperado 400 com todos os erros):"
# ferramenta que não existe
enviar /events '{"event_id":"00000000-0000-4000-8000-000000000901","developer_id":"dev-123","tool":"chatgpt","quantity":1,"cost_usd":1,"timestamp":"2026-12-01T10:00:00Z"}' \
  "400" "ferramenta inválida"
# quantidade zero e custo negativo
enviar /events '{"event_id":"00000000-0000-4000-8000-000000000902","developer_id":"dev-123","tool":"devin","quantity":0,"cost_usd":-5,"timestamp":"2026-12-01T10:00:00Z"}' \
  "400" "quantidade zero e custo negativo"
# event_id que não é UUID, sem developer_id e data no futuro
enviar /events '{"event_id":"abc","tool":"copilot","quantity":3,"cost_usd":0.12,"timestamp":"2099-01-01T00:00:00Z"}' \
  "400" "três erros de uma vez"

echo "Evento repetido (esperado 409):"
# mesmo event_id do evento 1, com outra data e outro custo: não grava nem conta no resumo
enviar /events '{"event_id":"00000000-0000-4000-8000-000000000001","developer_id":"dev-123","tool":"devin","quantity":99,"cost_usd":999,"timestamp":"2026-12-23T10:00:00Z"}' \
  "409" "event_id repetido"

if [ "$falhas" -gt 0 ]; then
  echo "$falhas envio(s) com resultado inesperado."
  exit 1
fi
echo "Pronto: 16 eventos, 19 logs, 3 inválidos recusados (400) e 1 repetido recusado (409)."
