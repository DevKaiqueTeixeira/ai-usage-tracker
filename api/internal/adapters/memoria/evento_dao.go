// Package memoria é um adaptador de saída: DAOs que guardam os dados na memória.
// Servem para rodar `go run` sem banco e nos testes. Os DAOs do DynamoDB implementam
// as mesmas portas, e só o main.go muda para trocar um pelo outro.
package memoria

import (
	"context"
	"sort"
	"sync"
	"time"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// EventoDAO guarda os eventos por developer. É seguro para várias requisições ao mesmo tempo.
type EventoDAO struct {
	mu      sync.RWMutex
	eventos map[string][]domain.Evento
	ids     map[string]bool // event_ids já gravados, para recusar duplicados
}

var _ ports.EventoRepositorio = (*EventoDAO)(nil)

func NovoEventoDAO() *EventoDAO {
	return &EventoDAO{eventos: map[string][]domain.Evento{}, ids: map[string]bool{}}
}

// Salvar grava o evento. Um event_id repetido devolve domain.ErrEventoDuplicado.
func (d *EventoDAO) Salvar(_ context.Context, evento domain.Evento) error {
	d.mu.Lock()
	defer d.mu.Unlock()

	if d.ids[evento.EventID] {
		return domain.ErrEventoDuplicado
	}
	d.ids[evento.EventID] = true
	d.eventos[evento.DeveloperID] = append(d.eventos[evento.DeveloperID], evento)
	return nil
}

// ListarPorDeveloper devolve uma página. A chave de cada evento é a mesma do DynamoDB
// ("timestamp#event_id"), então o Proximo funciona igual nos dois DAOs.
func (d *EventoDAO) ListarPorDeveloper(_ context.Context, developerID string, limite int, depoisDe string) (domain.PaginaEventos, error) {
	var restantes []domain.Evento
	for _, e := range d.copiaOrdenada(developerID) {
		if depoisDe == "" || chave(e) < depoisDe {
			restantes = append(restantes, e)
		}
	}
	if limite <= 0 || len(restantes) <= limite {
		return domain.PaginaEventos{Eventos: restantes}, nil
	}
	pagina := restantes[:limite]
	return domain.PaginaEventos{Eventos: pagina, Proximo: chave(pagina[limite-1])}, nil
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

// copiaOrdenada devolve uma cópia, do mais recente para o mais antigo (pela chave).
func (d *EventoDAO) copiaOrdenada(developerID string) []domain.Evento {
	d.mu.RLock()
	copia := append([]domain.Evento(nil), d.eventos[developerID]...)
	d.mu.RUnlock()

	sort.Slice(copia, func(i, j int) bool { return chave(copia[i]) > chave(copia[j]) })
	return copia
}

// chave é a mesma sk do DynamoDB: o timestamp primeiro faz a ordem alfabética ser a cronológica.
func chave(e domain.Evento) string {
	return e.Timestamp.UTC().Format(time.RFC3339) + "#" + e.EventID
}
