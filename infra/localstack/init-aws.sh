#!/bin/bash
# Roda dentro do LocalStack assim que ele fica pronto (pasta /etc/localstack/init/ready.d).
# Cria a tabela de eventos. "awslocal" é o comando "aws" já apontado para o LocalStack.
#
# Chaves (explicadas no README):
#   developer_id (HASH)  → partição: os eventos de uma pessoa ficam juntos
#   sk           (RANGE) → "timestamp#event_id": ordena por data
set -euo pipefail

TABELA="${DYNAMODB_TABLE:-usage_events}"

if awslocal dynamodb describe-table --table-name "$TABELA" > /dev/null 2>&1; then
  echo "Tabela $TABELA já existe"
  exit 0
fi

awslocal dynamodb create-table \
  --table-name "$TABELA" \
  --attribute-definitions \
    AttributeName=developer_id,AttributeType=S \
    AttributeName=sk,AttributeType=S \
  --key-schema \
    AttributeName=developer_id,KeyType=HASH \
    AttributeName=sk,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST > /dev/null

echo "Tabela $TABELA criada"
