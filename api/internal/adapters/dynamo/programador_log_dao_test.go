package dynamo

import (
	"context"
	"errors"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go-v2/service/dynamodb"

	"ai-usage-tracker/api/internal/domain"
)

// Integração com o LocalStack, como em evento_dao_test.go: pulado sem DYNAMODB_ENDPOINT.
func novoClienteDeTeste(t *testing.T) *dynamodb.Client {
	t.Helper()
	endpoint := os.Getenv("DYNAMODB_ENDPOINT")
	if endpoint == "" {
		t.Skip("DYNAMODB_ENDPOINT não definido: teste de integração pulado")
	}
	cliente, err := NovoCliente(context.Background(), Config{
		Endpoint: endpoint, Regiao: "us-east-1", ChaveAcesso: "test", Segredo: "test",
	})
	if err != nil {
		t.Fatal(err)
	}
	return cliente
}

func TestProgramadorDAONoDynamo(t *testing.T) {
	dao := NovoProgramadorDAO(novoClienteDeTeste(t), "developers")
	ctx := context.Background()
	id := fmt.Sprintf("teste-%d", time.Now().UnixNano())

	if err := dao.Criar(ctx, domain.Programador{ID: id, Nome: "Pessoa Teste"}); err != nil {
		t.Fatal(err)
	}
	if err := dao.Criar(ctx, domain.Programador{ID: id, Nome: "Repetida"}); !errors.Is(err, domain.ErrProgramadorJaExiste) {
		t.Fatalf("criar repetido: erro = %v", err)
	}
	if err := dao.Atualizar(ctx, domain.Programador{ID: id, Nome: "Nome Novo"}); err != nil {
		t.Fatal(err)
	}
	if p, err := dao.Buscar(ctx, id); err != nil || p.Nome != "Nome Novo" {
		t.Fatalf("buscar: %+v, %v", p, err)
	}
	if err := dao.Excluir(ctx, id); err != nil {
		t.Fatal(err)
	}
	if _, err := dao.Buscar(ctx, id); !errors.Is(err, domain.ErrProgramadorNaoEncontrado) {
		t.Fatalf("buscar excluído: erro = %v", err)
	}
	if err := dao.Excluir(ctx, id); !errors.Is(err, domain.ErrProgramadorNaoEncontrado) {
		t.Fatalf("excluir de novo: erro = %v", err)
	}
	if err := dao.Atualizar(ctx, domain.Programador{ID: id, Nome: "X"}); !errors.Is(err, domain.ErrProgramadorNaoEncontrado) {
		t.Fatalf("atualizar excluído: erro = %v", err)
	}
}

func TestLogDAONoDynamoOrdenaPorMilissegundo(t *testing.T) {
	dao := NovoLogDAO(novoClienteDeTeste(t), "chat_logs")
	ctx := context.Background()
	dev := fmt.Sprintf("teste-%d", time.Now().UnixNano())
	base := time.Date(2026, 12, 26, 10, 0, 0, 0, time.UTC)

	// Três envios no mesmo segundo, gravados fora de ordem.
	for _, ms := range []int{500, 5, 50} {
		r := domain.RegistroChat{
			ID: fmt.Sprintf("log-%03d", ms), DeveloperID: dev, DeveloperNome: "Teste", IA: "GPT", Nivel: "medio",
			Prompt: "Olá", Status: domain.StatusSucesso, Timestamp: base.Add(time.Duration(ms) * time.Millisecond),
		}
		if err := dao.Salvar(ctx, r); err != nil {
			t.Fatal(err)
		}
	}

	registros, err := dao.ListarPorDeveloper(ctx, dev, 10)
	if err != nil {
		t.Fatal(err)
	}
	ids := []string{registros[0].ID, registros[1].ID, registros[2].ID}
	if ids[0] != "log-500" || ids[1] != "log-050" || ids[2] != "log-005" {
		t.Fatalf("ordem = %v", ids)
	}
	if limitados, _ := dao.ListarPorDeveloper(ctx, dev, 2); len(limitados) != 2 {
		t.Fatalf("limite 2 devolveu %d", len(limitados))
	}
}
