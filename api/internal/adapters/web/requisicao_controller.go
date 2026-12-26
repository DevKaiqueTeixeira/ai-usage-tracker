package web

import (
	"log/slog"
	"net/http"
	"strconv"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// RequisicaoController expõe o registro das requisições para a aba Logs.
type RequisicaoController struct {
	servico ports.RequisicaoServico
	log     *slog.Logger
}

func NovoRequisicaoController(servico ports.RequisicaoServico, log *slog.Logger) *RequisicaoController {
	return &RequisicaoController{servico: servico, log: log}
}

func (c *RequisicaoController) Rotas(mux *http.ServeMux) {
	mux.HandleFunc("GET /request-logs", c.listar)
}

// RequisicaoResponse é uma requisição registrada, como GET /request-logs devolve.
type RequisicaoResponse struct {
	ID         string              `json:"id"`
	Timestamp  string              `json:"timestamp"`
	Method     string              `json:"method"`
	Path       string              `json:"path"`
	Status     int                 `json:"status"`
	Code       string              `json:"code,omitempty"`
	Message    string              `json:"message,omitempty"`
	Errors     []ErroCampoResponse `json:"errors,omitempty"`
	DurationMs int64               `json:"duration_ms"`
	Origin     string              `json:"origin"`
}

type ListaRequisicoesResponse struct {
	Items []RequisicaoResponse `json:"items"`
}

// GET /request-logs?limit=100 → as mais recentes primeiro; 400 se limit for inválido
func (c *RequisicaoController) listar(w http.ResponseWriter, r *http.Request) {
	limite := 0
	if texto := r.URL.Query().Get("limit"); texto != "" {
		numero, err := strconv.Atoi(texto)
		if err != nil || numero == 0 {
			responderJSON(w, http.StatusBadRequest, novoErro(CodigoValidacao, "a requisição tem erros de validação", []domain.ErroCampo{
				{Campo: "limit", Mensagem: "deve ser um inteiro entre 1 e 500"},
			}))
			return
		}
		limite = numero
	}

	registros, err := c.servico.Listar(r.Context(), limite)
	if err != nil {
		responderErro(w, r, c.log, err)
		return
	}
	resposta := ListaRequisicoesResponse{Items: make([]RequisicaoResponse, len(registros))}
	for i, reg := range registros {
		item := RequisicaoResponse{
			ID: reg.ID, Timestamp: reg.Momento.UTC().Format("2006-01-02T15:04:05.000Z07:00"),
			Method: reg.Metodo, Path: reg.Caminho, Status: reg.Status, Code: reg.Codigo, Message: reg.Mensagem,
			DurationMs: reg.DuracaoMs, Origin: reg.Origem,
		}
		for _, e := range reg.Erros {
			item.Errors = append(item.Errors, ErroCampoResponse{Field: e.Campo, Message: e.Mensagem})
		}
		resposta.Items[i] = item
	}
	responderJSON(w, http.StatusOK, resposta)
}
