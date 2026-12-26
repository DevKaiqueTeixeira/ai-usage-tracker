package ports

import (
	"context"

	"ai-usage-tracker/api/internal/domain"
)

// RegistrarChat é a entrada para gravar uma linha do log do chat, já sem nada de HTTP.
type RegistrarChat struct {
	DeveloperID string
	IA          string
	Nivel       string
	Prompt      string
	Status      string
	Ferramenta  string
	Quantidade  float64
	Unidade     string
	CustoUSD    float64
	EventID     string
	// Timestamp é opcional (ISO-8601, não pode estar no futuro). Vazio = agora.
	// Existe para o seed gravar logs com a mesma data dos eventos de exemplo.
	Timestamp string
}

// LogServico é a porta de entrada dos logs do chat.
type LogServico interface {
	// Registrar valida tudo (inclusive se o programador está cadastrado) e grava.
	Registrar(ctx context.Context, cmd RegistrarChat) (domain.RegistroChat, error)
	// Listar devolve do mais recente para o mais antigo. developerID vazio = todos.
	Listar(ctx context.Context, developerID string, limite int) ([]domain.RegistroChat, error)
}

// LogRepositorio é a porta de saída: onde os logs ficam guardados.
type LogRepositorio interface {
	Salvar(ctx context.Context, r domain.RegistroChat) error
	ListarPorDeveloper(ctx context.Context, developerID string, limite int) ([]domain.RegistroChat, error)
	ListarTodos(ctx context.Context, limite int) ([]domain.RegistroChat, error)
}
