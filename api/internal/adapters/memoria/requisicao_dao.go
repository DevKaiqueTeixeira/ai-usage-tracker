package memoria

import (
	"context"
	"sort"
	"sync"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// RequisicaoDAO guarda as requisições numa lista (modo sem banco e testes).
type RequisicaoDAO struct {
	mu        sync.RWMutex
	registros []domain.RegistroRequisicao
}

var _ ports.RequisicaoRepositorio = (*RequisicaoDAO)(nil)

func NovoRequisicaoDAO() *RequisicaoDAO {
	return &RequisicaoDAO{}
}

func (d *RequisicaoDAO) Salvar(_ context.Context, r domain.RegistroRequisicao) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.registros = append(d.registros, r)
	return nil
}

func (d *RequisicaoDAO) ListarRecentes(_ context.Context, limite int) ([]domain.RegistroRequisicao, error) {
	// Copia de trás para frente: no mesmo milissegundo, a gravada por último vem antes.
	d.mu.RLock()
	copia := make([]domain.RegistroRequisicao, 0, len(d.registros))
	for i := len(d.registros) - 1; i >= 0; i-- {
		copia = append(copia, d.registros[i])
	}
	d.mu.RUnlock()

	sort.SliceStable(copia, func(i, j int) bool { return copia[i].Momento.After(copia[j].Momento) })
	if limite > 0 && len(copia) > limite {
		copia = copia[:limite]
	}
	return copia, nil
}
