package service

import (
	"context"
	"fmt"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

const (
	LimitePadraoRequisicoes = 100
	LimiteMaximoRequisicoes = 500
)

// RequisicaoService guarda e lista as requisições que a API respondeu.
type RequisicaoService struct {
	repo ports.RequisicaoRepositorio
}

var _ ports.RequisicaoServico = (*RequisicaoService)(nil)

func NovoRequisicaoService(repo ports.RequisicaoRepositorio) *RequisicaoService {
	return &RequisicaoService{repo: repo}
}

func (s *RequisicaoService) Registrar(ctx context.Context, r domain.RegistroRequisicao) error {
	if r.ID == "" {
		r.ID = novoUUID()
	}
	if err := s.repo.Salvar(ctx, r); err != nil {
		return fmt.Errorf("gravar requisição: %w", err)
	}
	return nil
}

func (s *RequisicaoService) Listar(ctx context.Context, limite int) ([]domain.RegistroRequisicao, error) {
	if limite == 0 {
		limite = LimitePadraoRequisicoes
	}
	if limite < 1 || limite > LimiteMaximoRequisicoes {
		return nil, &domain.ErroValidacao{Erros: []domain.ErroCampo{
			{Campo: "limit", Mensagem: fmt.Sprintf("deve ser um inteiro entre 1 e %d", LimiteMaximoRequisicoes)},
		}}
	}
	return s.repo.ListarRecentes(ctx, limite)
}
