package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/domain"
)

func TestRequisicoesSaemDaMaisRecenteParaAMaisAntigaComLimite(t *testing.T) {
	s := NovoRequisicaoService(memoria.NovoRequisicaoDAO())
	base := time.Date(2026, 12, 26, 10, 0, 0, 0, time.UTC)
	for i := range 3 {
		if err := s.Registrar(context.Background(), domain.RegistroRequisicao{Momento: base.Add(time.Duration(i) * time.Second), Status: 200 + i}); err != nil {
			t.Fatal(err)
		}
	}

	lista, err := s.Listar(context.Background(), 2)
	if err != nil {
		t.Fatal(err)
	}
	if len(lista) != 2 || lista[0].Status != 202 || lista[1].Status != 201 {
		t.Errorf("lista = %+v", lista)
	}
	if lista[0].ID == "" {
		t.Error("o service deveria gerar o ID")
	}
}

func TestListarRequisicoesRecusaLimiteForaDoIntervalo(t *testing.T) {
	_, err := NovoRequisicaoService(memoria.NovoRequisicaoDAO()).Listar(context.Background(), 501)

	var validacao *domain.ErroValidacao
	if !errors.As(err, &validacao) {
		t.Fatalf("erro = %v, esperado validação", err)
	}
}
