package dynamo

import (
	"context"
	"errors"
	"fmt"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// ProgramadorDAO guarda os programadores na tabela "developers".
//
// Modelagem: só a chave de partição developer_id. Todas as operações do CRUD são
// por ID (GetItem, PutItem, DeleteItem). A listagem usa Scan, que lê a tabela inteira:
// aceitável aqui, porque o cadastro de programadores é pequeno.
type ProgramadorDAO struct {
	cliente *dynamodb.Client
	tabela  string
}

var _ ports.ProgramadorRepositorio = (*ProgramadorDAO)(nil)

func NovoProgramadorDAO(cliente *dynamodb.Client, tabela string) *ProgramadorDAO {
	return &ProgramadorDAO{cliente: cliente, tabela: tabela}
}

type itemProgramador struct {
	DeveloperID string `dynamodbav:"developer_id"`
	Name        string `dynamodbav:"name"`
}

func (d *ProgramadorDAO) Listar(ctx context.Context) ([]domain.Programador, error) {
	paginas := dynamodb.NewScanPaginator(d.cliente, &dynamodb.ScanInput{TableName: aws.String(d.tabela)})

	var lista []domain.Programador
	for paginas.HasMorePages() {
		pagina, err := paginas.NextPage(ctx)
		if err != nil {
			return nil, err
		}
		var itens []itemProgramador
		if err := attributevalue.UnmarshalListOfMaps(pagina.Items, &itens); err != nil {
			return nil, fmt.Errorf("ler programadores: %w", err)
		}
		for _, it := range itens {
			lista = append(lista, domain.Programador{ID: it.DeveloperID, Nome: it.Name})
		}
	}
	return lista, nil
}

func (d *ProgramadorDAO) Buscar(ctx context.Context, id string) (domain.Programador, error) {
	resposta, err := d.cliente.GetItem(ctx, &dynamodb.GetItemInput{
		TableName: aws.String(d.tabela),
		Key:       chaveProgramador(id),
	})
	if err != nil {
		return domain.Programador{}, err
	}
	if resposta.Item == nil {
		return domain.Programador{}, domain.ErrProgramadorNaoEncontrado
	}
	var it itemProgramador
	if err := attributevalue.UnmarshalMap(resposta.Item, &it); err != nil {
		return domain.Programador{}, fmt.Errorf("ler programador: %w", err)
	}
	return domain.Programador{ID: it.DeveloperID, Nome: it.Name}, nil
}

// Criar só grava se o ID ainda não existir (condição no próprio DynamoDB, sem corrida).
func (d *ProgramadorDAO) Criar(ctx context.Context, p domain.Programador) error {
	err := d.gravar(ctx, p, "attribute_not_exists(developer_id)")
	if condicaoFalhou(err) {
		return domain.ErrProgramadorJaExiste
	}
	return err
}

// Atualizar só grava se o ID já existir.
func (d *ProgramadorDAO) Atualizar(ctx context.Context, p domain.Programador) error {
	err := d.gravar(ctx, p, "attribute_exists(developer_id)")
	if condicaoFalhou(err) {
		return domain.ErrProgramadorNaoEncontrado
	}
	return err
}

func (d *ProgramadorDAO) Excluir(ctx context.Context, id string) error {
	_, err := d.cliente.DeleteItem(ctx, &dynamodb.DeleteItemInput{
		TableName:           aws.String(d.tabela),
		Key:                 chaveProgramador(id),
		ConditionExpression: aws.String("attribute_exists(developer_id)"),
	})
	if condicaoFalhou(err) {
		return domain.ErrProgramadorNaoEncontrado
	}
	return err
}

func (d *ProgramadorDAO) gravar(ctx context.Context, p domain.Programador, condicao string) error {
	atributos, err := attributevalue.MarshalMap(itemProgramador{DeveloperID: p.ID, Name: p.Nome})
	if err != nil {
		return fmt.Errorf("converter programador: %w", err)
	}
	_, err = d.cliente.PutItem(ctx, &dynamodb.PutItemInput{
		TableName:           aws.String(d.tabela),
		Item:                atributos,
		ConditionExpression: aws.String(condicao),
	})
	return err
}

func chaveProgramador(id string) map[string]types.AttributeValue {
	return map[string]types.AttributeValue{"developer_id": &types.AttributeValueMemberS{Value: id}}
}

// condicaoFalhou diz se o DynamoDB recusou a gravação por causa da ConditionExpression.
func condicaoFalhou(err error) bool {
	var falha *types.ConditionalCheckFailedException
	return errors.As(err, &falha)
}
