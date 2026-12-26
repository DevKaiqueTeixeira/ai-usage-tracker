package dynamo

import (
	"context"
	"errors"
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
	return NovoEventoDAO(cliente, tabela, "event_ids")
}

// idDeTeste gera um UUID diferente a cada execução: a tabela event_ids guarda os IDs
// usados, então IDs fixos dariam "duplicado" na segunda vez que o teste rodasse.
func idDeTeste(n int) string {
	return fmt.Sprintf("%08x-0000-4000-8000-%012d", time.Now().UnixNano()&0xffffffff, n)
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
			EventID:     idDeTeste(i),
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

	pagina, err := dao.ListarPorDeveloper(ctx, dev, 2, "")
	if err != nil {
		t.Fatal(err)
	}
	recentes := pagina.Eventos
	if len(recentes) != 2 || recentes[0].Timestamp.Day() != 15 || recentes[1].Timestamp.Day() != 1 || pagina.Proximo == "" {
		t.Fatalf("recentes fora de ordem: %+v", pagina)
	}
	resto, err := dao.ListarPorDeveloper(ctx, dev, 2, pagina.Proximo)
	if err != nil || len(resto.Eventos) != 1 || resto.Eventos[0].Timestamp.Day() != 30 || resto.Proximo != "" {
		t.Fatalf("segunda página: %+v, %v", resto, err)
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

func TestDAORecusaEventoDuplicadoNoDynamo(t *testing.T) {
	dao := novoDAO(t)
	ctx := context.Background()
	dev := fmt.Sprintf("teste-%d", time.Now().UnixNano())
	id := idDeTeste(9)
	primeiro, _ := time.Parse(time.RFC3339, "2026-12-10T10:00:00Z")

	if err := dao.Salvar(ctx, domain.Evento{EventID: id, DeveloperID: dev, Tool: domain.Copilot, Quantity: 1, CostUSD: 1, Timestamp: primeiro}); err != nil {
		t.Fatal(err)
	}
	// Mesmo event_id em outro horário: seria outra chave na tabela, mas a transação barra.
	outro := primeiro.Add(time.Hour)
	err := dao.Salvar(ctx, domain.Evento{EventID: id, DeveloperID: dev, Tool: domain.Copilot, Quantity: 1, CostUSD: 1, Timestamp: outro})
	if !errors.Is(err, domain.ErrEventoDuplicado) {
		t.Fatalf("esperava ErrEventoDuplicado, veio %v", err)
	}
	if pagina, _ := dao.ListarPorDeveloper(ctx, dev, 10, ""); len(pagina.Eventos) != 1 {
		t.Fatalf("o duplicado foi gravado: %d eventos", len(pagina.Eventos))
	}
}
