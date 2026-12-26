package service

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

const (
	LimitePadraoLogs   = 50
	LimiteMaximoLogs   = 200
	TamanhoMaximoTexto = 4000 // prompt
	TamanhoMaximoCurto = 50   // ai, unit
)

// LogService implementa ports.LogServico.
type LogService struct {
	repo          ports.LogRepositorio
	programadores ports.ProgramadorRepositorio
	agora         func() time.Time
}

var _ ports.LogServico = (*LogService)(nil)

func NovoLogService(repo ports.LogRepositorio, programadores ports.ProgramadorRepositorio, agora func() time.Time) *LogService {
	return &LogService{repo: repo, programadores: programadores, agora: agora}
}

// Registrar valida todos os campos de uma vez, confere se o programador existe e grava.
// O ID é sempre da API. O horário também, a não ser que venha um timestamp válido.
func (s *LogService) Registrar(ctx context.Context, cmd ports.RegistrarChat) (domain.RegistroChat, error) {
	cmd = limparComando(cmd)
	erros := validarRegistro(cmd)

	momento := s.agora().UTC()
	if cmd.Timestamp != "" {
		informado, err := time.Parse(time.RFC3339, cmd.Timestamp)
		switch {
		case err != nil:
			erros = append(erros, domain.ErroCampo{Campo: "timestamp", Mensagem: "deve estar no formato ISO-8601 (ex.: 2026-12-15T10:30:00Z)"})
		case informado.After(s.agora()):
			erros = append(erros, domain.ErroCampo{Campo: "timestamp", Mensagem: "não pode estar no futuro"})
		default:
			momento = informado.UTC()
		}
	}

	var programador domain.Programador
	if cmd.DeveloperID != "" {
		encontrado, err := s.programadores.Buscar(ctx, cmd.DeveloperID)
		switch {
		case errors.Is(err, domain.ErrProgramadorNaoEncontrado):
			erros = append(erros, domain.ErroCampo{Campo: "developer_id", Mensagem: "não está cadastrado"})
		case err != nil:
			return domain.RegistroChat{}, err
		default:
			programador = encontrado
		}
	}
	if len(erros) > 0 {
		return domain.RegistroChat{}, &domain.ErroValidacao{Erros: erros}
	}

	registro := domain.RegistroChat{
		ID:            novoUUID(),
		DeveloperID:   programador.ID,
		DeveloperNome: programador.Nome,
		IA:            cmd.IA,
		Nivel:         cmd.Nivel,
		Prompt:        cmd.Prompt,
		Status:        domain.StatusChat(cmd.Status),
		Ferramenta:    cmd.Ferramenta,
		Quantidade:    cmd.Quantidade,
		Unidade:       cmd.Unidade,
		CustoUSD:      cmd.CustoUSD,
		EventID:       cmd.EventID,
		Timestamp:     momento.Truncate(time.Millisecond),
	}
	if err := s.repo.Salvar(ctx, registro); err != nil {
		return domain.RegistroChat{}, err
	}
	return registro, nil
}

func (s *LogService) Listar(ctx context.Context, developerID string, limite int) ([]domain.RegistroChat, error) {
	if limite == 0 {
		limite = LimitePadraoLogs
	}
	if limite < 1 || limite > LimiteMaximoLogs {
		return nil, &domain.ErroValidacao{Erros: []domain.ErroCampo{
			{Campo: "limit", Mensagem: fmt.Sprintf("deve ser um inteiro entre 1 e %d", LimiteMaximoLogs)},
		}}
	}
	developerID = strings.TrimSpace(developerID)
	if developerID == "" {
		return s.repo.ListarTodos(ctx, limite)
	}
	return s.repo.ListarPorDeveloper(ctx, developerID, limite)
}

// validarRegistro devolve todos os problemas de uma vez, como no POST /events.
func validarRegistro(cmd ports.RegistrarChat) []domain.ErroCampo {
	var erros []domain.ErroCampo
	adicionar := func(campo, mensagem string) {
		erros = append(erros, domain.ErroCampo{Campo: campo, Mensagem: mensagem})
	}

	if cmd.DeveloperID == "" {
		adicionar("developer_id", "é obrigatório")
	}
	switch {
	case cmd.IA == "":
		adicionar("ai", "é obrigatório")
	case utf8.RuneCountInString(cmd.IA) > TamanhoMaximoCurto:
		adicionar("ai", "deve ter no máximo 50 caracteres")
	}
	if !slices.Contains(domain.Niveis, cmd.Nivel) {
		adicionar("level", "deve ser um de: "+strings.Join(domain.Niveis, ", "))
	}
	switch {
	case cmd.Prompt == "":
		adicionar("prompt", "é obrigatório")
	case utf8.RuneCountInString(cmd.Prompt) > TamanhoMaximoTexto:
		adicionar("prompt", "deve ter no máximo 4000 caracteres")
	}
	if !domain.StatusChat(cmd.Status).Valido() {
		adicionar("status", "deve ser success ou error")
	}
	if cmd.Ferramenta != "" && !domain.Ferramenta(cmd.Ferramenta).Valida() {
		adicionar("tool", "deve ser um de: "+listaFerramentas())
	}
	if cmd.Quantidade < 0 {
		adicionar("quantity", "deve ser maior ou igual a 0")
	}
	if utf8.RuneCountInString(cmd.Unidade) > TamanhoMaximoCurto {
		adicionar("unit", "deve ter no máximo 50 caracteres")
	}
	if cmd.CustoUSD < 0 {
		adicionar("cost_usd", "deve ser maior ou igual a 0")
	}
	if cmd.EventID != "" && !formatoUUID.MatchString(cmd.EventID) {
		adicionar("event_id", "deve ser um UUID válido")
	}
	return erros
}

func limparComando(cmd ports.RegistrarChat) ports.RegistrarChat {
	cmd.DeveloperID = strings.TrimSpace(cmd.DeveloperID)
	cmd.IA = strings.TrimSpace(cmd.IA)
	cmd.Nivel = strings.TrimSpace(cmd.Nivel)
	cmd.Prompt = strings.TrimSpace(cmd.Prompt)
	cmd.Status = strings.TrimSpace(cmd.Status)
	cmd.Ferramenta = strings.TrimSpace(cmd.Ferramenta)
	cmd.Unidade = strings.TrimSpace(cmd.Unidade)
	cmd.EventID = strings.TrimSpace(cmd.EventID)
	cmd.Timestamp = strings.TrimSpace(cmd.Timestamp)
	return cmd
}

// novoUUID gera um UUID versão 4 com a biblioteca padrão.
func novoUUID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}
