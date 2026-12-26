// Package ports define as portas do hexágono: as interfaces que ligam o núcleo ao mundo de fora.
// Um arquivo por recurso: eventos.go, programadores.go e logs.go.
//
//   - Porta de entrada (EventoServico): o que a aplicação oferece. A controller HTTP chama por aqui.
//   - Porta de saída (EventoRepositorio): o que a aplicação precisa para guardar dados.
//     Os DAOs (memória e DynamoDB) implementam estas interfaces.
package ports

import (
	"context"

	"ai-usage-tracker/api/internal/domain"
)

// RegistrarEvento é a entrada para gravar um evento, já sem nada de HTTP.
type RegistrarEvento struct {
	EventID     string
	DeveloperID string
	Tool        string
	Quantity    float64
	CostUSD     float64
	Timestamp   string
}

// EventoServico é a porta de entrada: os casos de uso da API.
type EventoServico interface {
	// Validar devolve todos os erros de regra da entrada (lista vazia = válida).
	Validar(cmd RegistrarEvento) []domain.ErroCampo
	Registrar(ctx context.Context, cmd RegistrarEvento) (domain.Evento, error)
	// ListarEventos devolve uma página. depoisDe vazio = do começo (os mais recentes).
	ListarEventos(ctx context.Context, developerID string, limite int, depoisDe string) (domain.PaginaEventos, error)
	Resumo(ctx context.Context, developerID, mes string) (domain.Resumo, error)
	Saude(ctx context.Context) error
}

// EventoRepositorio é a porta de saída: onde os eventos ficam guardados (o DAO implementa).
type EventoRepositorio interface {
	// Salvar grava o evento. Se o event_id já existir, devolve domain.ErrEventoDuplicado.
	Salvar(ctx context.Context, evento domain.Evento) error
	// ListarPorDeveloper devolve uma página, do mais recente para o mais antigo, até o limite.
	// depoisDe é o Proximo de uma página anterior ("timestamp#event_id"); vazio = do começo.
	ListarPorDeveloper(ctx context.Context, developerID string, limite int, depoisDe string) (domain.PaginaEventos, error)
	// ListarPorDeveloperNoMes devolve os eventos de um mês ("2026-12").
	ListarPorDeveloperNoMes(ctx context.Context, developerID, mes string) ([]domain.Evento, error)
	// Ping confirma que o armazenamento está acessível (usado no /health).
	Ping(ctx context.Context) error
}
