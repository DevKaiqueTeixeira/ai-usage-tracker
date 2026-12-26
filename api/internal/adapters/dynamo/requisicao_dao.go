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

// particaoRequisicoes é a única partição da tabela api_logs.
const particaoRequisicoes = "requisicoes"

// RequisicaoDAO guarda as requisições da API na tabela "api_logs".
//
//	tipo (partição)  → sempre "requisicoes"
//	sk   (ordenação) → "momento#id", com milissegundos de largura fixa
//
// Assim "as mais recentes" é uma Query de trás para frente, com Limit, sem Scan.
// Limitação conhecida: uma partição só recebe toda a escrita. Para um log de verdade em
// produção, o certo seria partir por dia (tipo = "2026-12-26") e expirar itens com TTL,
// ou mandar para uma ferramenta de logs (CloudWatch) em vez do banco.
type RequisicaoDAO struct {
	cliente *dynamodb.Client
	tabela  string
}

var _ ports.RequisicaoRepositorio = (*RequisicaoDAO)(nil)

func NovoRequisicaoDAO(cliente *dynamodb.Client, tabela string) *RequisicaoDAO {
	return &RequisicaoDAO{cliente: cliente, tabela: tabela}
}

type itemCampo struct {
	Field   string `dynamodbav:"field"`
	Message string `dynamodbav:"message"`
}

type itemRequisicao struct {
	Tipo      string      `dynamodbav:"tipo"`
	SK        string      `dynamodbav:"sk"`
	ID        string      `dynamodbav:"id"`
	Momento   string      `dynamodbav:"momento"`
	Metodo    string      `dynamodbav:"metodo"`
	Caminho   string      `dynamodbav:"caminho"`
	Status    int         `dynamodbav:"status"`
	Codigo    string      `dynamodbav:"codigo,omitempty"`
	Mensagem  string      `dynamodbav:"mensagem,omitempty"`
	Erros     []itemCampo `dynamodbav:"erros,omitempty"`
	DuracaoMs int64       `dynamodbav:"duracao_ms"`
	Origem    string      `dynamodbav:"origem"`
}

func (d *RequisicaoDAO) Salvar(ctx context.Context, r domain.RegistroRequisicao) error {
	momento := r.Momento.UTC().Format(formatoMomentoLog)
	item := itemRequisicao{
		Tipo: particaoRequisicoes, SK: momento + "#" + r.ID, ID: r.ID, Momento: momento,
		Metodo: r.Metodo, Caminho: r.Caminho, Status: r.Status, Codigo: r.Codigo, Mensagem: r.Mensagem,
		DuracaoMs: r.DuracaoMs, Origem: r.Origem,
	}
	for _, e := range r.Erros {
		item.Erros = append(item.Erros, itemCampo{Field: e.Campo, Message: e.Mensagem})
	}
	atributos, err := attributevalue.MarshalMap(item)
	if err != nil {
		return fmt.Errorf("converter requisição: %w", err)
	}
	_, err = d.cliente.PutItem(ctx, &dynamodb.PutItemInput{TableName: aws.String(d.tabela), Item: atributos})
	return err
}

func (d *RequisicaoDAO) ListarRecentes(ctx context.Context, limite int) ([]domain.RegistroRequisicao, error) {
	resposta, err := d.cliente.Query(ctx, &dynamodb.QueryInput{
		TableName:              aws.String(d.tabela),
		KeyConditionExpression: aws.String("tipo = :tipo"),
		ExpressionAttributeValues: map[string]types.AttributeValue{
			":tipo": &types.AttributeValueMemberS{Value: particaoRequisicoes},
		},
		ScanIndexForward: aws.Bool(false),
		Limit:            aws.Int32(int32(limite)),
	})
	if err != nil {
		return nil, err
	}

	var itens []itemRequisicao
	if err := attributevalue.UnmarshalListOfMaps(resposta.Items, &itens); err != nil {
		return nil, fmt.Errorf("ler requisições da tabela: %w", err)
	}
	registros := make([]domain.RegistroRequisicao, 0, len(itens))
	for _, it := range itens {
		momento, err := time.Parse(formatoMomentoLog, it.Momento)
		if err != nil {
			return nil, fmt.Errorf("momento inválido na requisição %s: %w", it.ID, err)
		}
		r := domain.RegistroRequisicao{
			ID: it.ID, Momento: momento, Metodo: it.Metodo, Caminho: it.Caminho, Status: it.Status,
			Codigo: it.Codigo, Mensagem: it.Mensagem, DuracaoMs: it.DuracaoMs, Origem: it.Origem,
		}
		for _, e := range it.Erros {
			r.Erros = append(r.Erros, domain.ErroCampo{Campo: e.Field, Mensagem: e.Message})
		}
		registros = append(registros, r)
	}
	return registros, nil
}
