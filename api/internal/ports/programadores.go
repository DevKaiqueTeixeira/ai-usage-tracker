package ports

import (
	"context"

	"ai-usage-tracker/api/internal/domain"
)

// ProgramadorServico é a porta de entrada do cadastro de programadores (CRUD).
// Criar e Atualizar devolvem *domain.ErroValidacao com todos os problemas de uma vez.
type ProgramadorServico interface {
	Listar(ctx context.Context) ([]domain.Programador, error)
	Buscar(ctx context.Context, id string) (domain.Programador, error)
	Criar(ctx context.Context, p domain.Programador) (domain.Programador, error)
	Atualizar(ctx context.Context, p domain.Programador) (domain.Programador, error)
	Excluir(ctx context.Context, id string) error
}

// ProgramadorRepositorio é a porta de saída: onde os programadores ficam guardados.
type ProgramadorRepositorio interface {
	Listar(ctx context.Context) ([]domain.Programador, error)
	// Buscar devolve domain.ErrProgramadorNaoEncontrado se o ID não existir.
	Buscar(ctx context.Context, id string) (domain.Programador, error)
	// Criar devolve domain.ErrProgramadorJaExiste se o ID já existir.
	Criar(ctx context.Context, p domain.Programador) error
	// Atualizar e Excluir devolvem domain.ErrProgramadorNaoEncontrado se o ID não existir.
	Atualizar(ctx context.Context, p domain.Programador) error
	Excluir(ctx context.Context, id string) error
}
