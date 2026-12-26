package memoria

import (
	"context"
	"sort"
	"sync"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// LogDAO guarda os logs do chat numa lista.
type LogDAO struct {
	mu        sync.RWMutex
	registros []domain.RegistroChat
}

var _ ports.LogRepositorio = (*LogDAO)(nil)

func NovoLogDAO() *LogDAO {
	return &LogDAO{}
}

func (d *LogDAO) Salvar(_ context.Context, r domain.RegistroChat) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.registros = append(d.registros, r)
	return nil
}

func (d *LogDAO) ListarPorDeveloper(_ context.Context, developerID string, limite int) ([]domain.RegistroChat, error) {
	var filtrados []domain.RegistroChat
	for _, r := range d.copiaOrdenada() {
		if r.DeveloperID == developerID {
			filtrados = append(filtrados, r)
		}
	}
	return cortar(filtrados, limite), nil
}

func (d *LogDAO) ListarTodos(_ context.Context, limite int) ([]domain.RegistroChat, error) {
	return cortar(d.copiaOrdenada(), limite), nil
}

// copiaOrdenada devolve uma cópia, do mais recente para o mais antigo.
func (d *LogDAO) copiaOrdenada() []domain.RegistroChat {
	d.mu.RLock()
	copia := append([]domain.RegistroChat(nil), d.registros...)
	d.mu.RUnlock()
	sort.SliceStable(copia, func(i, j int) bool { return copia[i].Timestamp.After(copia[j].Timestamp) })
	return copia
}

func cortar(lista []domain.RegistroChat, limite int) []domain.RegistroChat {
	if limite > 0 && len(lista) > limite {
		return lista[:limite]
	}
	return lista
}
