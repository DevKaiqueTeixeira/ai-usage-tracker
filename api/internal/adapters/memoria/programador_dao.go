package memoria

import (
	"context"
	"sync"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// ProgramadorDAO guarda os programadores num mapa, pelo ID.
type ProgramadorDAO struct {
	mu            sync.RWMutex
	programadores map[string]domain.Programador
}

var _ ports.ProgramadorRepositorio = (*ProgramadorDAO)(nil)

// NovoProgramadorDAO começa com os programadores informados (o cadastro inicial).
func NovoProgramadorDAO(iniciais ...domain.Programador) *ProgramadorDAO {
	d := &ProgramadorDAO{programadores: map[string]domain.Programador{}}
	for _, p := range iniciais {
		d.programadores[p.ID] = p
	}
	return d
}

func (d *ProgramadorDAO) Listar(context.Context) ([]domain.Programador, error) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	lista := make([]domain.Programador, 0, len(d.programadores))
	for _, p := range d.programadores {
		lista = append(lista, p)
	}
	return lista, nil
}

func (d *ProgramadorDAO) Buscar(_ context.Context, id string) (domain.Programador, error) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	p, existe := d.programadores[id]
	if !existe {
		return domain.Programador{}, domain.ErrProgramadorNaoEncontrado
	}
	return p, nil
}

func (d *ProgramadorDAO) Criar(_ context.Context, p domain.Programador) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if _, existe := d.programadores[p.ID]; existe {
		return domain.ErrProgramadorJaExiste
	}
	d.programadores[p.ID] = p
	return nil
}

func (d *ProgramadorDAO) Atualizar(_ context.Context, p domain.Programador) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if _, existe := d.programadores[p.ID]; !existe {
		return domain.ErrProgramadorNaoEncontrado
	}
	d.programadores[p.ID] = p
	return nil
}

func (d *ProgramadorDAO) Excluir(_ context.Context, id string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if _, existe := d.programadores[id]; !existe {
		return domain.ErrProgramadorNaoEncontrado
	}
	delete(d.programadores, id)
	return nil
}
