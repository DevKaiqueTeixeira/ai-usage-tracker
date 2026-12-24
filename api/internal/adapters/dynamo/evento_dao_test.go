package dynamo

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"ai-usage-tracker/api/internal/domain"
)

// Teste de integração: fala com um DynamoDB de verdade (o LocalStack).
// Só roda quando DYNAMODB_ENDPOINT está definido, por exemplo:
//
//	DYNAMODB_ENDPOINT=http://localhost:4566 go test ./internal/adapters/dynamo/
//
// Sem a variável, é pulado, para o `go test ./...` funcionar sem Docker.
func novoDAO(t *testing.T) *EventoDAO {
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
	tabela := os.Getenv("DYNAMODB_TABLE")
	if tabela == "" {
		tabela = "usage_events"
	}
	return NovoEventoDAO(cliente, tabela)
}

func TestDAOGravaEConsultaNoDynamo(t *testing.T) {
	dao := novoDAO(t)
	ctx := context.Background()

	// developer único por execução, para não misturar com dados de outros testes.
	dev := fmt.Sprintf("teste-%d", time.Now().UnixNano())
	momentos := []string{"2026-11-30T23:59:59Z", "2026-12-01T00:00:00Z", "2026-12-15T10:30:00Z"}
	for i, m := range momentos {
		quando, _ := time.Parse(time.RFC3339, m)
		err := dao.Salvar(ctx, domain.Evento{
			EventID:     fmt.Sprintf("00000000-0000-4000-8000-00000000000%d", i),
			DeveloperID: dev,
			Tool:        domain.Devin,
			Quantity:    1,
			CostUSD:     2.25,
			Timestamp:   quando,
		})
		if err != nil {
			t.Fatal(err)
		}
	}

	recentes, err := dao.ListarPorDeveloper(ctx, dev, 2)
	if err != nil {
		t.Fatal(err)
	}
	if len(recentes) != 2 || recentes[0].Timestamp.Day() != 15 || recentes[1].Timestamp.Day() != 1 {
		t.Fatalf("recentes fora de ordem: %+v", recentes)
	}

	dezembro, err := dao.ListarPorDeveloperNoMes(ctx, dev, "2026-12")
	if err != nil {
		t.Fatal(err)
	}
	if len(dezembro) != 2 {
		t.Fatalf("dezembro deveria ter 2 eventos (o de 30/11 fica de fora), veio %d", len(dezembro))
	}

	if err := dao.Ping(ctx); err != nil {
		t.Fatalf("ping: %v", err)
	}
}
