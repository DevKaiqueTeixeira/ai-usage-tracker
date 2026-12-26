package service

import (
	"context"
	"regexp"
	"sort"
	"strings"
	"unicode/utf8"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

const (
	TamanhoMaximoID   = 50
	TamanhoMinimoNome = 2
	TamanhoMaximoNome = 100
)

// O ID vira o developer_id dos eventos e aparece na URL, então fica simples:
// letras minúsculas, números e hífen (ex.: "dev-123").
var formatoIDProgramador = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

// ProgramadorService implementa ports.ProgramadorServico.
type ProgramadorService struct {
	repo ports.ProgramadorRepositorio
}

var _ ports.ProgramadorServico = (*ProgramadorService)(nil)

func NovoProgramadorService(repo ports.ProgramadorRepositorio) *ProgramadorService {
	return &ProgramadorService{repo: repo}
}

// validarRegras confere formato e tamanho. Campos vazios são tratados em validarCompleto.
func validarRegras(p domain.Programador) []domain.ErroCampo {
	var erros []domain.ErroCampo
	if p.ID != "" {
		switch {
		case utf8.RuneCountInString(p.ID) > TamanhoMaximoID:
			erros = append(erros, domain.ErroCampo{Campo: "developer_id", Mensagem: "deve ter no máximo 50 caracteres"})
		case !formatoIDProgramador.MatchString(p.ID):
			erros = append(erros, domain.ErroCampo{Campo: "developer_id", Mensagem: "use só letras minúsculas, números e hífen (ex.: dev-123)"})
		}
	}
	if p.Nome != "" {
		tamanho := utf8.RuneCountInString(p.Nome)
		if tamanho < TamanhoMinimoNome || tamanho > TamanhoMaximoNome {
			erros = append(erros, domain.ErroCampo{Campo: "name", Mensagem: "deve ter de 2 a 100 caracteres"})
		}
	}
	return erros
}

// Listar devolve os programadores em ordem alfabética de nome.
func (s *ProgramadorService) Listar(ctx context.Context) ([]domain.Programador, error) {
	lista, err := s.repo.Listar(ctx)
	if err != nil {
		return nil, err
	}
	sort.Slice(lista, func(i, j int) bool {
		return strings.ToLower(lista[i].Nome) < strings.ToLower(lista[j].Nome)
	})
	return lista, nil
}

func (s *ProgramadorService) Buscar(ctx context.Context, id string) (domain.Programador, error) {
	return s.repo.Buscar(ctx, id)
}

func (s *ProgramadorService) Criar(ctx context.Context, p domain.Programador) (domain.Programador, error) {
	p = limpar(p)
	if err := s.validarCompleto(p); err != nil {
		return domain.Programador{}, err
	}
	if err := s.repo.Criar(ctx, p); err != nil {
		return domain.Programador{}, err
	}
	return p, nil
}

// Atualizar troca o nome. O ID não muda: ele está gravado nos eventos e logs.
func (s *ProgramadorService) Atualizar(ctx context.Context, p domain.Programador) (domain.Programador, error) {
	p = limpar(p)
	if err := s.validarCompleto(p); err != nil {
		return domain.Programador{}, err
	}
	if err := s.repo.Atualizar(ctx, p); err != nil {
		return domain.Programador{}, err
	}
	return p, nil
}

// Excluir apaga só o cadastro. Os eventos e logs da pessoa continuam guardados (histórico).
func (s *ProgramadorService) Excluir(ctx context.Context, id string) error {
	return s.repo.Excluir(ctx, id)
}

// validarCompleto confere vazios e regras. O DTO também avisa os vazios, mas o service
// não depende da controller para garantir que só dado válido chega no banco.
func (s *ProgramadorService) validarCompleto(p domain.Programador) error {
	var erros []domain.ErroCampo
	if p.ID == "" {
		erros = append(erros, domain.ErroCampo{Campo: "developer_id", Mensagem: "é obrigatório"})
	}
	if p.Nome == "" {
		erros = append(erros, domain.ErroCampo{Campo: "name", Mensagem: "é obrigatório"})
	}
	erros = append(erros, validarRegras(p)...)
	if len(erros) > 0 {
		return &domain.ErroValidacao{Erros: erros}
	}
	return nil
}

func limpar(p domain.Programador) domain.Programador {
	return domain.Programador{
		ID:   strings.TrimSpace(p.ID),
		Nome: strings.Join(strings.Fields(p.Nome), " "), // tira espaços sobrando
	}
}
