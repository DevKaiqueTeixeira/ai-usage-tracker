package service

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

var horaFixa = time.Date(2026, 12, 26, 9, 30, 0, 0, time.UTC)

func novoLogService(agora func() time.Time) *LogService {
	programadores := memoria.NovoProgramadorDAO(
		domain.Programador{ID: "dev-123", Nome: "Kaique de Lima"},
		domain.Programador{ID: "dev-456", Nome: "Evellyn Cristina"},
	)
	return NovoLogService(memoria.NovoLogDAO(), programadores, agora)
}

func mensagemValida() ports.RegistrarChat {
	return ports.RegistrarChat{
		DeveloperID: "dev-123", IA: "Claude", Nivel: "medio", Prompt: "Olá", Status: "success",
		Ferramenta: "bedrock", Quantidade: 500, Unidade: "tokens", CustoUSD: 0.0075,
		EventID: "8f14e45f-ceea-4c6a-a1b2-3d4e5f6a7b8c",
	}
}

func TestRegistrarLogGuardaONomeEOHorarioDaAPI(t *testing.T) {
	registro, err := novoLogService(func() time.Time { return horaFixa }).Registrar(context.Background(), mensagemValida())
	if err != nil {
		t.Fatal(err)
	}
	if registro.DeveloperNome != "Kaique de Lima" {
		t.Fatalf("nome = %q", registro.DeveloperNome)
	}
	if !registro.Timestamp.Equal(horaFixa) || registro.ID == "" {
		t.Fatalf("registro = %+v", registro)
	}
}

func TestRegistrarLogAceitaTimestampDoPassadoERecusaFuturo(t *testing.T) {
	s := novoLogService(func() time.Time { return horaFixa })

	passado := mensagemValida()
	passado.Timestamp = "2026-11-14T15:00:00Z"
	registro, err := s.Registrar(context.Background(), passado)
	if err != nil || registro.Timestamp.Format(time.RFC3339) != "2026-11-14T15:00:00Z" {
		t.Fatalf("timestamp do passado: %+v, %v", registro, err)
	}

	for _, ruim := range []string{"2099-01-01T00:00:00Z", "ontem"} {
		cmd := mensagemValida()
		cmd.Timestamp = ruim
		var validacao *domain.ErroValidacao
		if _, err := s.Registrar(context.Background(), cmd); !errors.As(err, &validacao) || validacao.Erros[0].Campo != "timestamp" {
			t.Fatalf("timestamp %q deveria ser recusado, veio %v", ruim, err)
		}
	}
}

func TestRegistrarLogDeProgramadorNaoCadastradoDa400(t *testing.T) {
	cmd := mensagemValida()
	cmd.DeveloperID = "ninguem"

	_, err := novoLogService(time.Now).Registrar(context.Background(), cmd)

	if campos := camposComErro(t, err); campos["developer_id"] != "não está cadastrado" {
		t.Fatalf("erros = %v", campos)
	}
}

func TestRegistrarLogInvalidoDevolveTodosOsErros(t *testing.T) {
	cmd := ports.RegistrarChat{
		DeveloperID: "dev-123", IA: "Claude", Nivel: "maximo", Prompt: strings.Repeat("a", 4001),
		Status: "talvez", Ferramenta: "chatgpt", Quantidade: -1, CustoUSD: -1, EventID: "abc",
	}

	_, err := novoLogService(time.Now).Registrar(context.Background(), cmd)

	campos := camposComErro(t, err)
	for _, campo := range []string{"level", "prompt", "status", "tool", "quantity", "cost_usd", "event_id"} {
		if campos[campo] == "" {
			t.Fatalf("faltou erro em %s; erros = %v", campo, campos)
		}
	}
}

func TestFalhaDaIAEhRegistradaSemConsumo(t *testing.T) {
	cmd := ports.RegistrarChat{DeveloperID: "dev-123", IA: "Devin", Nivel: "alto", Prompt: "Olá", Status: "error"}

	if _, err := novoLogService(time.Now).Registrar(context.Background(), cmd); err != nil {
		t.Fatalf("falha da IA deveria ser aceita: %v", err)
	}
}

func TestListarLogsDoMaisRecenteEFiltrandoPorProgramador(t *testing.T) {
	momento := horaFixa
	s := novoLogService(func() time.Time { momento = momento.Add(time.Minute); return momento })
	ctx := context.Background()

	for _, dev := range []string{"dev-123", "dev-456", "dev-123"} {
		cmd := mensagemValida()
		cmd.DeveloperID = dev
		if _, err := s.Registrar(ctx, cmd); err != nil {
			t.Fatal(err)
		}
	}

	todos, _ := s.Listar(ctx, "", 0)
	if len(todos) != 3 || !todos[0].Timestamp.After(todos[1].Timestamp) {
		t.Fatalf("todos = %+v", todos)
	}
	doKaique, _ := s.Listar(ctx, "dev-123", 0)
	if len(doKaique) != 2 {
		t.Fatalf("logs do dev-123 = %d", len(doKaique))
	}
	if _, err := s.Listar(ctx, "", 500); err == nil {
		t.Fatal("limit 500 deveria ser recusado")
	}
}
