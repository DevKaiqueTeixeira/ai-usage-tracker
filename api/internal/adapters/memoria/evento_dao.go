// Package memoria é um adaptador de saída: um DAO que guarda os eventos na memória.
// Serve para começar sem banco. O DAO do DynamoDB vai implementar a mesma porta
// (ports.EventoRepositorio), e só o main.go muda para trocar um pelo outro.
package memoria

import (
	"context"
	"sort"
	"sync"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// EventoDAO guarda os eventos por developer. É seguro para várias requisições ao mesmo tempo.
type EventoDAO struct {
	mu      sync.RWMutex
	eventos map[string][]domain.Evento
}

var _ ports.EventoRepositorio = (*EventoDAO)(nil)

func NovoEventoDAO() *EventoDAO {
	return &EventoDAO{eventos: map[string][]domain.Evento{}}
}

// Salvar grava o evento. Se o event_id já existir, substitui (como o PutItem do DynamoDB).
func (d *EventoDAO) Salvar(_ context.Context, evento domain.Evento) error {
	d.mu.Lock()
	defer d.mu.Unlock()

	lista := d.eventos[evento.DeveloperID]
	for i, existente := range lista {
		if existente.EventID == evento.EventID {
			lista[i] = evento
			return nil
		}
	}
	d.eventos[evento.DeveloperID] = append(lista, evento)
	return nil
}

func (d *EventoDAO) ListarPorDeveloper(_ context.Context, developerID string, limite int) ([]domain.Evento, error) {
	ordenados := d.copiaOrdenada(developerID)
	if limite > 0 && len(ordenados) > limite {
		ordenados = ordenados[:limite]
	}
	return ordenados, nil
}

func (d *EventoDAO) ListarPorDeveloperNoMes(_ context.Context, developerID, mes string) ([]domain.Evento, error) {
	var doMes []domain.Evento
	for _, e := range d.copiaOrdenada(developerID) {
		if e.Timestamp.UTC().Format(domain.FormatoMes) == mes {
			doMes = append(doMes, e)
		}
	}
	return doMes, nil
}

func (d *EventoDAO) Ping(context.Context) error {
	return nil // a memória está sempre acessível
}

// copiaOrdenada devolve uma cópia, do mais recente para o mais antigo.
func (d *EventoDAO) copiaOrdenada(developerID string) []domain.Evento {
	d.mu.RLock()
	copia := append([]domain.Evento(nil), d.eventos[developerID]...)
	d.mu.RUnlock()

	sort.Slice(copia, func(i, j int) bool { return copia[i].Timestamp.After(copia[j].Timestamp) })
	return copia
}
