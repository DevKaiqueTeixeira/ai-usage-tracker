package web

import (
	"strings"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// formatoMomentoResposta: RFC3339 com milissegundos, para a tela ordenar envios do mesmo segundo.
const formatoMomentoResposta = "2006-01-02T15:04:05.000Z07:00"

// LogRequest é o JSON de POST /logs: uma mensagem enviada no chat.
// O log_id é gerado pela API. O timestamp é opcional: sem ele, a API usa a hora atual.
type LogRequest struct {
	DeveloperID string  `json:"developer_id"`
	AI          string  `json:"ai"`
	Level       string  `json:"level"`
	Prompt      string  `json:"prompt"`
	Status      string  `json:"status"`
	Tool        string  `json:"tool"`
	Quantity    float64 `json:"quantity"`
	Unit        string  `json:"unit"`
	CostUSD     float64 `json:"cost_usd"`
	EventID     string  `json:"event_id"`
	Timestamp   string  `json:"timestamp"`
}

// Validar confere só os campos obrigatórios vazios. As regras ficam no service.
func (r LogRequest) Validar() []domain.ErroCampo {
	var erros []domain.ErroCampo
	obrigatorios := []struct{ campo, valor string }{
		{"developer_id", r.DeveloperID},
		{"ai", r.AI},
		{"level", r.Level},
		{"prompt", r.Prompt},
		{"status", r.Status},
	}
	for _, o := range obrigatorios {
		if strings.TrimSpace(o.valor) == "" {
			erros = append(erros, domain.ErroCampo{Campo: o.campo, Mensagem: "é obrigatório"})
		}
	}
	return erros
}

func (r LogRequest) ParaComando() ports.RegistrarChat {
	return ports.RegistrarChat{
		DeveloperID: r.DeveloperID,
		IA:          r.AI,
		Nivel:       r.Level,
		Prompt:      r.Prompt,
		Status:      r.Status,
		Ferramenta:  r.Tool,
		Quantidade:  r.Quantity,
		Unidade:     r.Unit,
		CustoUSD:    r.CostUSD,
		EventID:     r.EventID,
		Timestamp:   r.Timestamp,
	}
}

type LogResponse struct {
	LogID         string  `json:"log_id"`
	DeveloperID   string  `json:"developer_id"`
	DeveloperName string  `json:"developer_name"`
	AI            string  `json:"ai"`
	Level         string  `json:"level"`
	Prompt        string  `json:"prompt"`
	Status        string  `json:"status"`
	Tool          string  `json:"tool,omitempty"`
	Quantity      float64 `json:"quantity"`
	Unit          string  `json:"unit,omitempty"`
	CostUSD       float64 `json:"cost_usd"`
	EventID       string  `json:"event_id,omitempty"`
	Timestamp     string  `json:"timestamp"`
}

type ListaLogsResponse struct {
	Items []LogResponse `json:"items"`
}

func novoLogResponse(r domain.RegistroChat) LogResponse {
	return LogResponse{
		LogID:         r.ID,
		DeveloperID:   r.DeveloperID,
		DeveloperName: r.DeveloperNome,
		AI:            r.IA,
		Level:         r.Nivel,
		Prompt:        r.Prompt,
		Status:        string(r.Status),
		Tool:          r.Ferramenta,
		Quantity:      r.Quantidade,
		Unit:          r.Unidade,
		CostUSD:       r.CustoUSD,
		EventID:       r.EventID,
		Timestamp:     r.Timestamp.UTC().Format(formatoMomentoResposta),
	}
}
