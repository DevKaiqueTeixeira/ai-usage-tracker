package web

import (
	"encoding/base64"
	"strings"
	"time"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// ---------- Entrada ----------

// EventoRequest é o JSON recebido em POST /events.
// quantity e cost_usd são ponteiros para diferenciar "não enviado" de "enviado com 0".
type EventoRequest struct {
	EventID     string   `json:"event_id"`
	DeveloperID string   `json:"developer_id"`
	Tool        string   `json:"tool"`
	Quantity    *float64 `json:"quantity"`
	CostUSD     *float64 `json:"cost_usd"`
	Timestamp   string   `json:"timestamp"`
}

// Validar confere só se os campos vieram preenchidos. As regras (UUID, ferramenta,
// valores, data) ficam no service.
func (r EventoRequest) Validar() []domain.ErroCampo {
	var erros []domain.ErroCampo
	obrigatorio := func(campo string) {
		erros = append(erros, domain.ErroCampo{Campo: campo, Mensagem: "é obrigatório"})
	}

	if strings.TrimSpace(r.EventID) == "" {
		obrigatorio("event_id")
	}
	if strings.TrimSpace(r.DeveloperID) == "" {
		obrigatorio("developer_id")
	}
	if strings.TrimSpace(r.Tool) == "" {
		obrigatorio("tool")
	}
	if r.Quantity == nil {
		obrigatorio("quantity")
	}
	if r.CostUSD == nil {
		obrigatorio("cost_usd")
	}
	if strings.TrimSpace(r.Timestamp) == "" {
		obrigatorio("timestamp")
	}
	return erros
}

// ParaComando converte o JSON na entrada do service, sem nada de HTTP.
func (r EventoRequest) ParaComando() ports.RegistrarEvento {
	cmd := ports.RegistrarEvento{
		EventID:     strings.TrimSpace(r.EventID),
		DeveloperID: strings.TrimSpace(r.DeveloperID),
		Tool:        strings.TrimSpace(r.Tool),
		Timestamp:   strings.TrimSpace(r.Timestamp),
	}
	if r.Quantity != nil {
		cmd.Quantity = *r.Quantity
	}
	if r.CostUSD != nil {
		cmd.CostUSD = *r.CostUSD
	}
	return cmd
}

// ---------- Saída (mesmo formato dos exemplos do case) ----------

type EventoResponse struct {
	EventID     string  `json:"event_id"`
	DeveloperID string  `json:"developer_id"`
	Tool        string  `json:"tool"`
	Quantity    float64 `json:"quantity"`
	CostUSD     float64 `json:"cost_usd"`
	Timestamp   string  `json:"timestamp"`
}

// ListaEventosResponse é uma página de GET /developers/{id}/events.
// next_token só aparece quando há mais eventos: é só mandar de volta em ?next_token=.
type ListaEventosResponse struct {
	Items     []EventoResponse `json:"items"`
	NextToken string           `json:"next_token,omitempty"`
}

// O next_token é a chave do último evento ("timestamp#event_id") em base64 para URL.
// Quem chama não precisa saber o formato: só devolve o token como recebeu.
func codificarToken(chave string) string {
	if chave == "" {
		return ""
	}
	return base64.RawURLEncoding.EncodeToString([]byte(chave))
}

// decodificarToken devolve a chave, ou ok=false se o token não veio desta API.
func decodificarToken(token string) (chave string, ok bool) {
	bruto, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil {
		return "", false
	}
	momento, id, achou := strings.Cut(string(bruto), "#")
	if !achou || id == "" {
		return "", false
	}
	if _, err := time.Parse(time.RFC3339, momento); err != nil {
		return "", false
	}
	return string(bruto), true
}

type TotaisFerramentaResponse struct {
	Quantity float64 `json:"quantity"`
	CostUSD  float64 `json:"cost_usd"`
	Events   int     `json:"events"`
}

type ResumoResponse struct {
	DeveloperID  string                              `json:"developer_id"`
	Month        string                              `json:"month"`
	TotalCostUSD float64                             `json:"total_cost_usd"`
	TotalEvents  int                                 `json:"total_events"`
	ByTool       map[string]TotaisFerramentaResponse `json:"by_tool"`
	LastActivity *string                             `json:"last_activity"`
}

func novoEventoResponse(e domain.Evento) EventoResponse {
	return EventoResponse{
		EventID:     e.EventID,
		DeveloperID: e.DeveloperID,
		Tool:        string(e.Tool),
		Quantity:    e.Quantity,
		CostUSD:     e.CostUSD,
		Timestamp:   e.Timestamp.UTC().Format(time.RFC3339),
	}
}

func novoResumoResponse(r domain.Resumo) ResumoResponse {
	resposta := ResumoResponse{
		DeveloperID:  r.DeveloperID,
		Month:        r.Month,
		TotalCostUSD: r.TotalCostUSD,
		TotalEvents:  r.TotalEvents,
		ByTool:       map[string]TotaisFerramentaResponse{},
	}
	for ferramenta, totais := range r.ByTool {
		resposta.ByTool[string(ferramenta)] = TotaisFerramentaResponse(totais)
	}
	if r.LastActivity != nil {
		momento := r.LastActivity.UTC().Format(time.RFC3339)
		resposta.LastActivity = &momento
	}
	return resposta
}
