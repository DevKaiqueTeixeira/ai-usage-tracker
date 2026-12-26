package dynamo

import (
	"context"
	"fmt"
	"sort"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// formatoMomentoLog tem largura fixa (milissegundos sempre com 3 dígitos), para a ordem
// alfabética da sk ser a ordem cronológica, mesmo com vários envios no mesmo segundo.
const formatoMomentoLog = "2006-01-02T15:04:05.000Z07:00"

// LogDAO guarda os logs do chat na tabela "chat_logs".
//
// Modelagem igual à dos eventos:
//
//	developer_id (partição)  → os logs de uma pessoa ficam juntos
//	sk           (ordenação) → "timestamp#log_id"
//
// Logs de uma pessoa: Query de trás para frente, com Limit. Logs de todo mundo: Scan,
// ordenado na API. Com muito volume, o certo seria um índice secundário (GSI) por data.
type LogDAO struct {
	cliente *dynamodb.Client
	tabela  string
}

var _ ports.LogRepositorio = (*LogDAO)(nil)

func NovoLogDAO(cliente *dynamodb.Client, tabela string) *LogDAO {
	return &LogDAO{cliente: cliente, tabela: tabela}
}

type itemLog struct {
	DeveloperID   string  `dynamodbav:"developer_id"`
	SK            string  `dynamodbav:"sk"`
	LogID         string  `dynamodbav:"log_id"`
	DeveloperName string  `dynamodbav:"developer_name"`
	AI            string  `dynamodbav:"ai"`
	Level         string  `dynamodbav:"level"`
	Prompt        string  `dynamodbav:"prompt"`
	Status        string  `dynamodbav:"status"`
	Tool          string  `dynamodbav:"tool,omitempty"`
	Quantity      float64 `dynamodbav:"quantity"`
	Unit          string  `dynamodbav:"unit,omitempty"`
	CostUSD       float64 `dynamodbav:"cost_usd"`
	EventID       string  `dynamodbav:"event_id,omitempty"`
	Timestamp     string  `dynamodbav:"timestamp"`
}

func (d *LogDAO) Salvar(ctx context.Context, r domain.RegistroChat) error {
	momento := r.Timestamp.UTC().Format(formatoMomentoLog)
	atributos, err := attributevalue.MarshalMap(itemLog{
		DeveloperID:   r.DeveloperID,
		SK:            momento + "#" + r.ID,
		LogID:         r.ID,
		DeveloperName: r.DeveloperNome,
		AI:            r.IA,
		Level:         r.Nivel,
		Prompt:        r.Prompt,
		Status:        string(r.Status),
		Tool:          r.Ferramenta,
		Quantity:      r.Quantidade,
		Unit:          r.Unidade,
		CostUSD:       r.CustoUSD,
		EventID:       r.EventID,
		Timestamp:     momento,
	})
	if err != nil {
		return fmt.Errorf("converter log: %w", err)
	}
	_, err = d.cliente.PutItem(ctx, &dynamodb.PutItemInput{TableName: aws.String(d.tabela), Item: atributos})
	return err
}

func (d *LogDAO) ListarPorDeveloper(ctx context.Context, developerID string, limite int) ([]domain.RegistroChat, error) {
	resposta, err := d.cliente.Query(ctx, &dynamodb.QueryInput{
		TableName:              aws.String(d.tabela),
		KeyConditionExpression: aws.String("developer_id = :dev"),
		ExpressionAttributeValues: map[string]types.AttributeValue{
			":dev": &types.AttributeValueMemberS{Value: developerID},
		},
		ScanIndexForward: aws.Bool(false),
		Limit:            aws.Int32(int32(limite)),
	})
	if err != nil {
		return nil, err
	}
	return paraRegistros(resposta.Items)
}

func (d *LogDAO) ListarTodos(ctx context.Context, limite int) ([]domain.RegistroChat, error) {
	paginas := dynamodb.NewScanPaginator(d.cliente, &dynamodb.ScanInput{TableName: aws.String(d.tabela)})

	var todos []domain.RegistroChat
	for paginas.HasMorePages() {
		pagina, err := paginas.NextPage(ctx)
		if err != nil {
			return nil, err
		}
		registros, err := paraRegistros(pagina.Items)
		if err != nil {
			return nil, err
		}
		todos = append(todos, registros...)
	}

	sort.SliceStable(todos, func(i, j int) bool { return todos[i].Timestamp.After(todos[j].Timestamp) })
	if len(todos) > limite {
		todos = todos[:limite]
	}
	return todos, nil
}

func paraRegistros(atributos []map[string]types.AttributeValue) ([]domain.RegistroChat, error) {
	var itens []itemLog
	if err := attributevalue.UnmarshalListOfMaps(atributos, &itens); err != nil {
		return nil, fmt.Errorf("ler logs da tabela: %w", err)
	}

	registros := make([]domain.RegistroChat, 0, len(itens))
	for _, it := range itens {
		momento, err := time.Parse(formatoMomentoLog, it.Timestamp)
		if err != nil {
			return nil, fmt.Errorf("timestamp inválido no log %s: %w", it.LogID, err)
		}
		registros = append(registros, domain.RegistroChat{
			ID:            it.LogID,
			DeveloperID:   it.DeveloperID,
			DeveloperNome: it.DeveloperName,
			IA:            it.AI,
			Nivel:         it.Level,
			Prompt:        it.Prompt,
			Status:        domain.StatusChat(it.Status),
			Ferramenta:    it.Tool,
			Quantidade:    it.Quantity,
			Unidade:       it.Unit,
			CustoUSD:      it.CostUSD,
			EventID:       it.EventID,
			Timestamp:     momento,
		})
	}
	return registros, nil
}
