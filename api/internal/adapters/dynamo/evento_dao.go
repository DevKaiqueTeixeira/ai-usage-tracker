// Package dynamo é um adaptador de saída: o DAO que guarda os eventos no DynamoDB
// (no LocalStack, em desenvolvimento). Implementa a mesma porta do DAO em memória.
//
// Modelagem da tabela:
//
//	developer_id (chave de partição)  → todos os eventos de uma pessoa ficam juntos
//	sk           (chave de ordenação) → "timestamp#event_id", ex.: "2026-12-15T10:30:00Z#8f14..."
//
// Como o timestamp vem primeiro e sempre no mesmo formato (UTC, RFC3339), a ordem
// alfabética da sk é a ordem cronológica. Assim, as duas consultas do case são uma
// única Query cada, sem varrer a tabela:
//   - eventos recentes: Query no developer_id, de trás para frente (ScanIndexForward=false)
//   - eventos do mês:   Query no developer_id com begins_with(sk, "2026-12")
package dynamo

import (
	"context"
	"fmt"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// EventoDAO lê e grava eventos numa tabela do DynamoDB.
type EventoDAO struct {
	cliente *dynamodb.Client
	tabela  string
}

var _ ports.EventoRepositorio = (*EventoDAO)(nil)

func NovoEventoDAO(cliente *dynamodb.Client, tabela string) *EventoDAO {
	return &EventoDAO{cliente: cliente, tabela: tabela}
}

// item é o formato do evento dentro da tabela.
type item struct {
	DeveloperID string  `dynamodbav:"developer_id"`
	SK          string  `dynamodbav:"sk"`
	EventID     string  `dynamodbav:"event_id"`
	Tool        string  `dynamodbav:"tool"`
	Quantity    float64 `dynamodbav:"quantity"`
	CostUSD     float64 `dynamodbav:"cost_usd"`
	Timestamp   string  `dynamodbav:"timestamp"`
}

// Salvar grava o evento (PutItem). O mesmo event_id no mesmo instante substitui o anterior.
func (d *EventoDAO) Salvar(ctx context.Context, evento domain.Evento) error {
	atributos, err := attributevalue.MarshalMap(paraItem(evento))
	if err != nil {
		return fmt.Errorf("converter evento: %w", err)
	}
	_, err = d.cliente.PutItem(ctx, &dynamodb.PutItemInput{
		TableName: aws.String(d.tabela),
		Item:      atributos,
	})
	return err
}

// ListarPorDeveloper devolve os eventos mais recentes, até o limite.
func (d *EventoDAO) ListarPorDeveloper(ctx context.Context, developerID string, limite int) ([]domain.Evento, error) {
	resposta, err := d.cliente.Query(ctx, &dynamodb.QueryInput{
		TableName:              aws.String(d.tabela),
		KeyConditionExpression: aws.String("developer_id = :dev"),
		ExpressionAttributeValues: map[string]types.AttributeValue{
			":dev": &types.AttributeValueMemberS{Value: developerID},
		},
		ScanIndexForward: aws.Bool(false), // do mais recente para o mais antigo
		Limit:            aws.Int32(int32(limite)),
	})
	if err != nil {
		return nil, err
	}
	return paraEventos(resposta.Items)
}

// ListarPorDeveloperNoMes devolve todos os eventos do mês. Usa paginação, porque o
// DynamoDB devolve no máximo 1 MB por chamada.
func (d *EventoDAO) ListarPorDeveloperNoMes(ctx context.Context, developerID, mes string) ([]domain.Evento, error) {
	paginas := dynamodb.NewQueryPaginator(d.cliente, &dynamodb.QueryInput{
		TableName:              aws.String(d.tabela),
		KeyConditionExpression: aws.String("developer_id = :dev AND begins_with(sk, :mes)"),
		ExpressionAttributeValues: map[string]types.AttributeValue{
			":dev": &types.AttributeValueMemberS{Value: developerID},
			":mes": &types.AttributeValueMemberS{Value: mes},
		},
		ScanIndexForward: aws.Bool(false),
	})

	var eventos []domain.Evento
	for paginas.HasMorePages() {
		pagina, err := paginas.NextPage(ctx)
		if err != nil {
			return nil, err
		}
		convertidos, err := paraEventos(pagina.Items)
		if err != nil {
			return nil, err
		}
		eventos = append(eventos, convertidos...)
	}
	return eventos, nil
}

// Ping confirma que a tabela existe e responde (usado no /health).
func (d *EventoDAO) Ping(ctx context.Context) error {
	_, err := d.cliente.DescribeTable(ctx, &dynamodb.DescribeTableInput{TableName: aws.String(d.tabela)})
	return err
}

func paraItem(e domain.Evento) item {
	momento := e.Timestamp.UTC().Format(time.RFC3339)
	return item{
		DeveloperID: e.DeveloperID,
		SK:          momento + "#" + e.EventID,
		EventID:     e.EventID,
		Tool:        string(e.Tool),
		Quantity:    e.Quantity,
		CostUSD:     e.CostUSD,
		Timestamp:   momento,
	}
}

func paraEventos(atributos []map[string]types.AttributeValue) ([]domain.Evento, error) {
	var itens []item
	if err := attributevalue.UnmarshalListOfMaps(atributos, &itens); err != nil {
		return nil, fmt.Errorf("ler eventos da tabela: %w", err)
	}

	eventos := make([]domain.Evento, 0, len(itens))
	for _, it := range itens {
		momento, err := time.Parse(time.RFC3339, it.Timestamp)
		if err != nil {
			return nil, fmt.Errorf("timestamp inválido na tabela (%s): %w", it.EventID, err)
		}
		eventos = append(eventos, domain.Evento{
			EventID:     it.EventID,
			DeveloperID: it.DeveloperID,
			Tool:        domain.Ferramenta(it.Tool),
			Quantity:    it.Quantity,
			CostUSD:     it.CostUSD,
			Timestamp:   momento,
		})
	}
	return eventos, nil
}
