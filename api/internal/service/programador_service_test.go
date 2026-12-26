package service

import (
	"context"
	"errors"
	"testing"

	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/domain"
)

func novoProgramadorService() *ProgramadorService {
	return NovoProgramadorService(memoria.NovoProgramadorDAO(domain.Programador{ID: "dev-123", Nome: "Kaique de Lima"}))
}

func camposComErro(t *testing.T, err error) map[string]string {
	t.Helper()
	var validacao *domain.ErroValidacao
	if !errors.As(err, &validacao) {
		t.Fatalf("esperava ErroValidacao, veio %v", err)
	}
	campos := map[string]string{}
	for _, e := range validacao.Erros {
		campos[e.Campo] = e.Mensagem
	}
	return campos
}

func TestCriarProgramadorLimpaEspacosDoNome(t *testing.T) {
	criado, err := novoProgramadorService().Criar(context.Background(), domain.Programador{ID: " dev-999 ", Nome: "  Ana   Souza "})
	if err != nil {
		t.Fatal(err)
	}
	if criado.ID != "dev-999" || criado.Nome != "Ana Souza" {
		t.Fatalf("criado = %+v", criado)
	}
}

func TestCriarProgramadorDevolveTodosOsErros(t *testing.T) {
	_, err := novoProgramadorService().Criar(context.Background(), domain.Programador{ID: "Dev 1!", Nome: "A"})

	campos := camposComErro(t, err)
	if len(campos) != 2 || campos["developer_id"] == "" || campos["name"] == "" {
		t.Fatalf("erros = %v", campos)
	}
}

func TestCriarProgramadorComIDRepetidoDaConflito(t *testing.T) {
	_, err := novoProgramadorService().Criar(context.Background(), domain.Programador{ID: "dev-123", Nome: "Outra Pessoa"})

	if !errors.Is(err, domain.ErrProgramadorJaExiste) {
		t.Fatalf("erro = %v", err)
	}
}

func TestAtualizarEExcluirProgramadorInexistenteDa404(t *testing.T) {
	s := novoProgramadorService()

	if _, err := s.Atualizar(context.Background(), domain.Programador{ID: "ninguem", Nome: "Fulano"}); !errors.Is(err, domain.ErrProgramadorNaoEncontrado) {
		t.Fatalf("atualizar: erro = %v", err)
	}
	if err := s.Excluir(context.Background(), "ninguem"); !errors.Is(err, domain.ErrProgramadorNaoEncontrado) {
		t.Fatalf("excluir: erro = %v", err)
	}
}

func TestListarProgramadoresEmOrdemAlfabetica(t *testing.T) {
	s := novoProgramadorService()
	_, _ = s.Criar(context.Background(), domain.Programador{ID: "dev-1", Nome: "beatriz"})
	_, _ = s.Criar(context.Background(), domain.Programador{ID: "dev-2", Nome: "Ana"})

	lista, err := s.Listar(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	nomes := []string{lista[0].Nome, lista[1].Nome, lista[2].Nome}
	if nomes[0] != "Ana" || nomes[1] != "beatriz" || nomes[2] != "Kaique de Lima" {
		t.Fatalf("ordem = %v", nomes)
	}
}
