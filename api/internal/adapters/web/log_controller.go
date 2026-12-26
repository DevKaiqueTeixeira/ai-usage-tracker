package web

import (
	"log/slog"
	"net/http"
	"strconv"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// LogController recebe os logs do chat e devolve o histórico para a tela de Logs.
type LogController struct {
	servico ports.LogServico
	log     *slog.Logger
}

func NovoLogController(servico ports.LogServico, log *slog.Logger) *LogController {
	return &LogController{servico: servico, log: log}
}

func (c *LogController) Rotas(mux *http.ServeMux) {
	mux.HandleFunc("POST /logs", c.registrar)
	mux.HandleFunc("GET /logs", c.listar)
}

// POST /logs → 201; 400 com todos os erros (inclusive programador não cadastrado)
func (c *LogController) registrar(w http.ResponseWriter, r *http.Request) {
	var req LogRequest
	if !lerJSON(w, r, &req) {
		return
	}
	registro, err := c.servico.Registrar(r.Context(), req.ParaComando())
	if err != nil {
		responderErro(w, r, c.log, comErrosDoDTO(err, req.Validar()))
		return
	}
	// Vai para o log da API também (sem o prompt, que pode ser grande ou sensível).
	c.log.Info("mensagem do chat",
		"developer_id", registro.DeveloperID,
		"ia", registro.IA,
		"status", registro.Status,
		"cost_usd", registro.CustoUSD,
	)
	responderJSON(w, http.StatusCreated, novoLogResponse(registro))
}

// GET /logs?developer_id=dev-123&limit=50 → 200 do mais recente para o mais antigo
func (c *LogController) listar(w http.ResponseWriter, r *http.Request) {
	limite := 0
	if texto := r.URL.Query().Get("limit"); texto != "" {
		numero, err := strconv.Atoi(texto)
		if err != nil || numero == 0 {
			responderJSON(w, http.StatusBadRequest, novoErro(CodigoValidacao, "a requisição tem erros de validação", []domain.ErroCampo{
				{Campo: "limit", Mensagem: "deve ser um inteiro entre 1 e 200"},
			}))
			return
		}
		limite = numero
	}

	registros, err := c.servico.Listar(r.Context(), r.URL.Query().Get("developer_id"), limite)
	if err != nil {
		responderErro(w, r, c.log, err)
		return
	}
	resposta := ListaLogsResponse{Items: make([]LogResponse, len(registros))}
	for i, reg := range registros {
		resposta.Items[i] = novoLogResponse(reg)
	}
	responderJSON(w, http.StatusOK, resposta)
}
