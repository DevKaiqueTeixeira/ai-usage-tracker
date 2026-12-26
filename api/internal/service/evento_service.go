// Package service tem os casos de uso: valida as regras do negócio e chama o DAO.
package service

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"time"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

const (
	LimitePadrao = 20
	LimiteMaximo = 100
)

var (
	formatoUUID = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
	formatoMes  = regexp.MustCompile(`^\d{4}-(0[1-9]|1[0-2])$`)
)

// EventoService implementa ports.EventoServico.
type EventoService struct {
	repo  ports.EventoRepositorio
	agora func() time.Time // relógio injetável, para os testes controlarem "agora"
}

// Garante em tempo de compilação que o service cumpre a porta de entrada.
var _ ports.EventoServico = (*EventoService)(nil)

func NovoEventoService(repo ports.EventoRepositorio, agora func() time.Time) *EventoService {
	return &EventoService{repo: repo, agora: agora}
}

// Validar confere as regras do case. Campos vazios são ignorados aqui:
// quem avisa "é obrigatório" é o DTO, para não repetir o mesmo campo duas vezes.
func (s *EventoService) Validar(cmd ports.RegistrarEvento) []domain.ErroCampo {
	var erros []domain.ErroCampo
	adicionar := func(campo, mensagem string) {
		erros = append(erros, domain.ErroCampo{Campo: campo, Mensagem: mensagem})
	}

	if cmd.EventID != "" && !formatoUUID.MatchString(cmd.EventID) {
		adicionar("event_id", "deve ser um UUID válido")
	}
	if cmd.Tool != "" && !domain.Ferramenta(cmd.Tool).Valida() {
		adicionar("tool", "deve ser um de: "+listaFerramentas())
	}
	if cmd.Quantity <= 0 {
		adicionar("quantity", "deve ser maior que 0")
	}
	if cmd.CostUSD < 0 {
		adicionar("cost_usd", "deve ser maior ou igual a 0")
	}
	if cmd.Timestamp != "" {
		momento, err := time.Parse(time.RFC3339, cmd.Timestamp)
		switch {
		case err != nil:
			adicionar("timestamp", "deve estar no formato ISO-8601 (ex.: 2026-12-15T10:30:00Z)")
		case momento.After(s.agora()):
			adicionar("timestamp", "não pode estar no futuro")
		}
	}
	return erros
}

// Registrar valida o evento e, se estiver tudo certo, grava pelo DAO.
func (s *EventoService) Registrar(ctx context.Context, cmd ports.RegistrarEvento) (domain.Evento, error) {
	if erros := s.Validar(cmd); len(erros) > 0 {
		return domain.Evento{}, &domain.ErroValidacao{Erros: erros}
	}

	momento, _ := time.Parse(time.RFC3339, cmd.Timestamp) // já validado acima
	evento := domain.Evento{
		EventID:     cmd.EventID,
		DeveloperID: cmd.DeveloperID,
		Tool:        domain.Ferramenta(cmd.Tool),
		Quantity:    cmd.Quantity,
		CostUSD:     cmd.CostUSD,
		Timestamp:   momento.UTC(),
	}
	if err := s.repo.Salvar(ctx, evento); err != nil {
		return domain.Evento{}, fmt.Errorf("salvar evento: %w", err) // %w mantém o ErrEventoDuplicado
	}
	return evento, nil
}

// ListarEventos devolve uma página dos eventos mais recentes. limite 0 usa o padrão (20).
// depoisDe é o Proximo da página anterior, para o "carregar mais".
func (s *EventoService) ListarEventos(ctx context.Context, developerID string, limite int, depoisDe string) (domain.PaginaEventos, error) {
	if limite == 0 {
		limite = LimitePadrao
	}
	if limite < 1 || limite > LimiteMaximo {
		return domain.PaginaEventos{}, erroLimite()
	}

	pagina, err := s.repo.ListarPorDeveloper(ctx, developerID, limite, depoisDe)
	if err != nil {
		return domain.PaginaEventos{}, fmt.Errorf("listar eventos: %w", err)
	}
	// 404 só na primeira página: depois dela, uma página vazia é só o fim da lista.
	if len(pagina.Eventos) == 0 && depoisDe == "" {
		return domain.PaginaEventos{}, domain.ErrNaoEncontrado
	}
	return pagina, nil
}

// Resumo calcula o consumo do mês. mes vazio usa o mês atual.
func (s *EventoService) Resumo(ctx context.Context, developerID, mes string) (domain.Resumo, error) {
	if mes == "" {
		mes = s.agora().UTC().Format(domain.FormatoMes)
	}
	if !formatoMes.MatchString(mes) {
		return domain.Resumo{}, &domain.ErroValidacao{Erros: []domain.ErroCampo{
			{Campo: "month", Mensagem: "deve estar no formato YYYY-MM (ex.: 2026-12)"},
		}}
	}

	// 404 só quando a pessoa não tem nenhum evento; um mês sem eventos devolve zeros.
	algum, err := s.repo.ListarPorDeveloper(ctx, developerID, 1, "")
	if err != nil {
		return domain.Resumo{}, fmt.Errorf("verificar developer: %w", err)
	}
	if len(algum.Eventos) == 0 {
		return domain.Resumo{}, domain.ErrNaoEncontrado
	}

	doMes, err := s.repo.ListarPorDeveloperNoMes(ctx, developerID, mes)
	if err != nil {
		return domain.Resumo{}, fmt.Errorf("listar eventos do mês: %w", err)
	}
	return domain.CalcularResumo(doMes, developerID, mes), nil
}

// Saude confirma que o armazenamento responde.
func (s *EventoService) Saude(ctx context.Context) error {
	return s.repo.Ping(ctx)
}

func erroLimite() error {
	return &domain.ErroValidacao{Erros: []domain.ErroCampo{
		{Campo: "limit", Mensagem: fmt.Sprintf("deve ser um inteiro entre 1 e %d", LimiteMaximo)},
	}}
}

func listaFerramentas() string {
	nomes := make([]string, len(domain.Ferramentas))
	for i, f := range domain.Ferramentas {
		nomes[i] = string(f)
	}
	return strings.Join(nomes, ", ")
}
