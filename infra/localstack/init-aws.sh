#!/bin/bash
# Roda dentro do LocalStack assim que ele fica pronto (pasta /etc/localstack/init/ready.d).
# Faz o papel de "migration": cria as tabelas e o cadastro inicial de programadores.
# "awslocal" é o comando "aws" já apontado para o LocalStack.
#
# Tabelas (explicadas no README):
#   usage_events → eventos de consumo do case   chave: developer_id + sk ("timestamp#event_id")
#   event_ids    → event_ids já gravados        chave: event_id (barra evento duplicado → 409)
#   developers   → cadastro de programadores    chave: developer_id
#   chat_logs    → mensagens enviadas no chat   chave: developer_id + sk ("timestamp#log_id")
#
# O developer_id liga tudo: um programador tem vários eventos e vários logs.
set -euo pipefail

# criar_tabela NOME [com_ordenacao | CHAVE]
#   com_ordenacao → developer_id + sk;  CHAVE → só essa chave;  vazio → só developer_id
criar_tabela() {
  local tabela="$1" chave="developer_id"
  if awslocal dynamodb describe-table --table-name "$tabela" > /dev/null 2>&1; then
    echo "Tabela $tabela já existe"
    return 0
  fi

  if [ "${2:-}" = "com_ordenacao" ]; then
    awslocal dynamodb create-table \
      --table-name "$tabela" \
      --attribute-definitions AttributeName=developer_id,AttributeType=S AttributeName=sk,AttributeType=S \
      --key-schema AttributeName=developer_id,KeyType=HASH AttributeName=sk,KeyType=RANGE \
      --billing-mode PAY_PER_REQUEST > /dev/null
  else
    [ -n "${2:-}" ] && chave="$2"
    awslocal dynamodb create-table \
      --table-name "$tabela" \
      --attribute-definitions AttributeName="$chave",AttributeType=S \
      --key-schema AttributeName="$chave",KeyType=HASH \
      --billing-mode PAY_PER_REQUEST > /dev/null
  fi
  awslocal dynamodb wait table-exists --table-name "$tabela"
  echo "Tabela $tabela criada"
}

# cadastrar ID NOME (só grava se o ID ainda não existir)
cadastrar() {
  awslocal dynamodb put-item \
    --table-name developers \
    --item "{\"developer_id\":{\"S\":\"$1\"},\"name\":{\"S\":\"$2\"}}" \
    --condition-expression "attribute_not_exists(developer_id)" > /dev/null 2>&1 || true
}

criar_tabela usage_events com_ordenacao
criar_tabela event_ids event_id
criar_tabela developers

# Cadastro inicial. dev-123, dev-456 e dev-789 são os mesmos IDs do scripts/seed.sh.
cadastrar dev-123 "Kaique de Lima"
cadastrar dev-456 "Evellyn Cristina"
cadastrar dev-789 "Juliano Lanzi"
cadastrar dev-012 "Mariana Elisa"
echo "Programadores cadastrados"

# Por último: o healthcheck do compose espera por esta tabela, então quando ela
# existir, todo o resto já está pronto.
criar_tabela chat_logs com_ordenacao
