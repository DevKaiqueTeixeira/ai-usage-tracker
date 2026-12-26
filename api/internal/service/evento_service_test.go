package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// "Agora" fixo, para os testes de data não dependerem do dia em que rodam.
var agora = time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC)

func novoService() *EventoService {
	return NovoEventoService(memoria.NovoEventoDAO(), func() time.Time { return agora })
}

func eventoValido() ports.RegistrarEvento {
	return ports.RegistrarEvento{
		EventID:     "8f14e45f-ceea-4c6a-a1b2-3d4e5f6a7b8c",
		DeveloperID: "dev-123",
		Tool:        "devin",
		Quantity:    12.5,
		CostUSD:     28.13,
		Timestamp:   "2026-12-15T10:30:00Z",
	}
}

func campos(erros []domain.ErroCampo) []string {
	nomes := make([]string, len(erros))
	for i, e := range erros {
		nomes[i] = e.Campo
	}
	return nomes
}

func TestValidarAceitaEventoDoCase(t *testing.T) {
	if erros := novoService().Validar(eventoValido()); len(erros) != 0 {
		t.Fatalf("esperava nenhum erro, veio %v", erros)
	}
}

func TestValidarDevolveTodosOsErrosDeUmaVez(t *testing.T) {
	cmd := ports.RegistrarEvento{
		EventID:     "nao-e-uuid",
		DeveloperID: "dev-123",
		Tool:        "chatgpt",
		Quantity:    0,
		CostUSD:     -1,
		Timestamp:   "2027-01-01T00:00:00Z", // depois de "agora"
	}

	got := campos(novoService().Validar(cmd))
	want := []string{"event_id", "tool", "quantity", "cost_usd", "timestamp"}
	if len(got) != len(want) {
		t.Fatalf("campos com erro = %v, esperado %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("campos com erro = %v, esperado %v", got, want)
		}
	}
}

func TestValidarRegrasDeLimite(t *testing.T) {
	casos := []struct {
		nome   string
		mudar  func(*ports.RegistrarEvento)
		valido bool
	}{
		{"custo zero é aceito", func(c *ports.RegistrarEvento) { c.CostUSD = 0 }, true},
		{"quantidade negativa", func(c *ports.RegistrarEvento) { c.Quantity = -2 }, false},
		{"timestamp sem fuso", func(c *ports.RegistrarEvento) { c.Timestamp = "2026-12-15 10:30" }, false},
		{"timestamp igual a agora é aceito", func(c *ports.RegistrarEvento) { c.Timestamp = agora.Format(time.RFC3339) }, true},
		{"copilot e bedrock são aceitos", func(c *ports.RegistrarEvento) { c.Tool = "bedrock" }, true},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			cmd := eventoValido()
			caso.mudar(&cmd)
			erros := novoService().Validar(cmd)
			if (len(erros) == 0) != caso.valido {
				t.Fatalf("válido = %v, erros = %v", caso.valido, erros)
			}
		})
	}
}

func TestRegistrarNaoGravaEventoInvalido(t *testing.T) {
	s := novoService()
	cmd := eventoValido()
	cmd.Tool = "chatgpt"

	_, err := s.Registrar(context.Background(), cmd)

	var validacao *domain.ErroValidacao
	if !errors.As(err, &validacao) {
		t.Fatalf("esperava ErroValidacao, veio %v", err)
	}
	if _, err := s.ListarEventos(context.Background(), "dev-123", 0, ""); !errors.Is(err, domain.ErrNaoEncontrado) {
		t.Fatalf("o evento inválido não deveria ter sido gravado (erro = %v)", err)
	}
}

// registrar grava eventos válidos para os testes de leitura.
func registrar(t *testing.T, s *EventoService, eventos ...ports.RegistrarEvento) {
	t.Helper()
	for _, e := range eventos {
		if _, err := s.Registrar(context.Background(), e); err != nil {
			t.Fatalf("registrar %s: %v", e.EventID, err)
		}
	}
}

func evento(id, tool string, quantidade, custo float64, momento string) ports.RegistrarEvento {
	return ports.RegistrarEvento{
		EventID:     "00000000-0000-4000-8000-00000000000" + id,
		DeveloperID: "dev-123",
		Tool:        tool,
		Quantity:    quantidade,
		CostUSD:     custo,
		Timestamp:   momento,
	}
}

func TestResumoSomaOMesPorFerramenta(t *testing.T) {
	s := novoService()
	registrar(t, s,
		evento("1", "devin", 2.5, 5.63, "2026-12-22T14:05:00Z"),
		evento("2", "devin", 12.5, 28.13, "2026-12-15T10:30:00Z"),
		evento("3", "copilot", 42, 1.68, "2026-12-20T09:40:00Z"),
		evento("4", "bedrock", 18500, 7.03, "2026-12-18T16:20:00Z"),
		evento("5", "copilot", 60, 2.40, "2026-11-14T15:00:00Z"), // outro mês: não entra
	)

	resumo, err := s.Resumo(context.Background(), "dev-123", "2026-12")
	if err != nil {
		t.Fatal(err)
	}

	if resumo.TotalCostUSD != 42.47 || resumo.TotalEvents != 4 {
		t.Fatalf("total = %v em %d eventos, esperado 42.47 em 4", resumo.TotalCostUSD, resumo.TotalEvents)
	}
	devin := resumo.ByTool[domain.Devin]
	if devin.Quantity != 15 || devin.CostUSD != 33.76 || devin.Events != 2 {
		t.Fatalf("devin = %+v", devin)
	}
	if resumo.ByTool[domain.Copilot].Events != 1 {
		t.Fatalf("copilot de novembro entrou no resumo de dezembro: %+v", resumo.ByTool[domain.Copilot])
	}
	if got := resumo.LastActivity.Format(time.RFC3339); got != "2026-12-22T14:05:00Z" {
		t.Fatalf("última atividade = %s", got)
	}
}

func TestResumoDeMesSemEventosDevolveZeros(t *testing.T) {
	s := novoService()
	registrar(t, s, evento("1", "devin", 1, 2.25, "2026-11-10T10:00:00Z"))

	resumo, err := s.Resumo(context.Background(), "dev-123", "2026-12")
	if err != nil {
		t.Fatal(err)
	}
	if resumo.TotalEvents != 0 || resumo.TotalCostUSD != 0 || resumo.LastActivity != nil {
		t.Fatalf("esperava resumo zerado, veio %+v", resumo)
	}
}

func TestResumoSemMesUsaOMesAtual(t *testing.T) {
	s := novoService()
	registrar(t, s, evento("1", "devin", 1, 2.25, "2026-12-10T10:00:00Z"))

	resumo, err := s.Resumo(context.Background(), "dev-123", "")
	if err != nil {
		t.Fatal(err)
	}
	if resumo.Month != "2026-12" || resumo.TotalEvents != 1 {
		t.Fatalf("resumo = %+v", resumo)
	}
}

func TestResumoErros(t *testing.T) {
	s := novoService()
	registrar(t, s, evento("1", "devin", 1, 2.25, "2026-12-10T10:00:00Z"))

	var validacao *domain.ErroValidacao
	if _, err := s.Resumo(context.Background(), "dev-123", "abc"); !errors.As(err, &validacao) {
		t.Fatalf("month=abc deveria ser erro de validação, veio %v", err)
	}
	if _, err := s.Resumo(context.Background(), "ninguem", "2026-12"); !errors.Is(err, domain.ErrNaoEncontrado) {
		t.Fatalf("developer sem dados deveria ser ErrNaoEncontrado, veio %v", err)
	}
}

func TestListarEventosDoMaisRecenteComLimite(t *testing.T) {
	s := novoService()
	registrar(t, s,
		evento("1", "devin", 1, 1, "2026-12-01T10:00:00Z"),
		evento("2", "devin", 1, 1, "2026-12-03T10:00:00Z"),
		evento("3", "devin", 1, 1, "2026-12-02T10:00:00Z"),
	)

	pagina, err := s.ListarEventos(context.Background(), "dev-123", 2, "")
	if err != nil {
		t.Fatal(err)
	}
	eventos := pagina.Eventos
	if len(eventos) != 2 || eventos[0].Timestamp.Day() != 3 || eventos[1].Timestamp.Day() != 2 {
		t.Fatalf("eventos = %+v", eventos)
	}

	var validacao *domain.ErroValidacao
	if _, err := s.ListarEventos(context.Background(), "dev-123", 101, ""); !errors.As(err, &validacao) {
		t.Fatalf("limit=101 deveria ser erro de validação, veio %v", err)
	}
}

func TestListarEventosEmPaginas(t *testing.T) {
	s := novoService()
	registrar(t, s,
		evento("1", "devin", 1, 1, "2026-12-01T10:00:00Z"),
		evento("2", "devin", 1, 1, "2026-12-02T10:00:00Z"),
		evento("3", "devin", 1, 1, "2026-12-03T10:00:00Z"),
	)
	ctx := context.Background()

	primeira, err := s.ListarEventos(ctx, "dev-123", 2, "")
	if err != nil || len(primeira.Eventos) != 2 || primeira.Proximo == "" {
		t.Fatalf("primeira página: %+v, %v", primeira, err)
	}
	segunda, err := s.ListarEventos(ctx, "dev-123", 2, primeira.Proximo)
	if err != nil || len(segunda.Eventos) != 1 || segunda.Eventos[0].Timestamp.Day() != 1 {
		t.Fatalf("segunda página: %+v, %v", segunda, err)
	}
	if segunda.Proximo != "" {
		t.Fatalf("a última página não deveria ter próximo, veio %q", segunda.Proximo)
	}

	// Exatamente o limite: não pode sobrar um "carregar mais" que traz página vazia.
	exata, _ := s.ListarEventos(ctx, "dev-123", 3, "")
	if exata.Proximo != "" {
		t.Fatalf("com 3 eventos e limite 3 não há próxima página, veio %q", exata.Proximo)
	}
}

func TestEventoDuplicadoNaoGravaNemContaDuasVezes(t *testing.T) {
	s := novoService()
	ctx := context.Background()
	original := evento("1", "devin", 2, 4.50, "2026-12-10T10:00:00Z")
	registrar(t, s, original)

	repetido := original
	repetido.Timestamp = "2026-12-11T10:00:00Z" // mesmo event_id, outro horário
	repetido.CostUSD = 99
	if _, err := s.Registrar(ctx, repetido); !errors.Is(err, domain.ErrEventoDuplicado) {
		t.Fatalf("esperava ErrEventoDuplicado, veio %v", err)
	}

	resumo, err := s.Resumo(ctx, "dev-123", "2026-12")
	if err != nil {
		t.Fatal(err)
	}
	if resumo.TotalEvents != 1 || resumo.TotalCostUSD != 4.50 {
		t.Fatalf("o duplicado entrou no resumo: %+v", resumo)
	}
}
