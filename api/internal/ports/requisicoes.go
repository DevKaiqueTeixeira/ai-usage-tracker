package ports

import (
	"context"

	"ai-usage-tracker/api/internal/domain"
)

// RequisicaoServico é a porta de entrada do registro de requisições da API.
type RequisicaoServico interface {
	// Registrar guarda uma requisição já respondida (chamado pelo middleware web.Auditoria).
	Registrar(ctx context.Context, r domain.RegistroRequisicao) error
	// Listar devolve da mais recente para a mais antiga.
	Listar(ctx context.Context, limite int) ([]domain.RegistroRequisicao, error)
}

// RequisicaoRepositorio é a porta de saída: onde as requisições ficam guardadas.
type RequisicaoRepositorio interface {
	Salvar(ctx context.Context, r domain.RegistroRequisicao) error
	ListarRecentes(ctx context.Context, limite int) ([]domain.RegistroRequisicao, error)
}
