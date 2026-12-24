// Package web é o adaptador de entrada HTTP: controller, DTOs e security (CORS).
package web

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// Tamanho máximo do corpo do POST, para ninguém mandar um JSON gigante.
const limiteCorpo = 1 << 20 // 1 MB

// EventoController recebe as requisições, converte com os DTOs e chama o service.
type EventoController struct {
	servico ports.EventoServico
	log     *slog.Logger
}

func NovoEventoController(servico ports.EventoServico, log *slog.Logger) *EventoController {
	return &EventoController{servico: servico, log: log}
}

// Rotas registra os endpoints do case.
func (c *EventoController) Rotas(mux *http.ServeMux) {
	mux.HandleFunc("POST /events", c.criarEvento)
	mux.HandleFunc("GET /developers/{developer_id}/events", c.listarEventos)
	mux.HandleFunc("GET /developers/{developer_id}/summary", c.resumo)
	mux.HandleFunc("GET /health", c.saude)
}

// POST /events
func (c *EventoController) criarEvento(w http.ResponseWriter, r *http.Request) {
	var req EventoRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, limiteCorpo)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, novoErrosResponse([]domain.ErroCampo{
			{Campo: "body", Mensagem: "JSON inválido"},
		}))
		return
	}

	// O case pede todos os erros de uma vez: junta os vazios (DTO) com as regras (service).
	cmd := req.ParaComando()
	erros := juntarErros(req.Validar(), c.servico.Validar(cmd))
	if len(erros) > 0 {
		responderJSON(w, http.StatusBadRequest, novoErrosResponse(erros))
		return
	}

	evento, err := c.servico.Registrar(r.Context(), cmd)
	if err != nil {
		c.responderErro(w, r, err)
		return
	}
	responderJSON(w, http.StatusCreated, novoEventoResponse(evento))
}

// GET /developers/{developer_id}/events?limit=20
func (c *EventoController) listarEventos(w http.ResponseWriter, r *http.Request) {
	limite := 0 // 0 = padrão do service
	if texto := r.URL.Query().Get("limit"); texto != "" {
		numero, err := strconv.Atoi(texto)
		if err != nil {
			responderJSON(w, http.StatusBadRequest, novoErrosResponse([]domain.ErroCampo{
				{Campo: "limit", Mensagem: "deve ser um inteiro entre 1 e 100"},
			}))
			return
		}
		if numero == 0 {
			numero = -1 // "limit=0" é inválido, não "use o padrão"
		}
		limite = numero
	}

	eventos, err := c.servico.ListarEventos(r.Context(), r.PathValue("developer_id"), limite)
	if err != nil {
		c.responderErro(w, r, err)
		return
	}

	resposta := ListaEventosResponse{Items: make([]EventoResponse, len(eventos))}
	for i, e := range eventos {
		resposta.Items[i] = novoEventoResponse(e)
	}
	responderJSON(w, http.StatusOK, resposta)
}

// GET /developers/{developer_id}/summary?month=2026-12
func (c *EventoController) resumo(w http.ResponseWriter, r *http.Request) {
	resumo, err := c.servico.Resumo(r.Context(), r.PathValue("developer_id"), r.URL.Query().Get("month"))
	if err != nil {
		c.responderErro(w, r, err)
		return
	}
	responderJSON(w, http.StatusOK, novoResumoResponse(resumo))
}

// GET /health
func (c *EventoController) saude(w http.ResponseWriter, r *http.Request) {
	if err := c.servico.Saude(r.Context()); err != nil {
		c.log.Error("health falhou", "erro", err)
		responderJSON(w, http.StatusServiceUnavailable, MensagemResponse{Message: "armazenamento indisponível"})
		return
	}
	responderJSON(w, http.StatusOK, MensagemResponse{Message: "ok"})
}

// responderErro traduz os erros do núcleo em status HTTP.
func (c *EventoController) responderErro(w http.ResponseWriter, r *http.Request, err error) {
	var validacao *domain.ErroValidacao
	switch {
	case errors.As(err, &validacao):
		responderJSON(w, http.StatusBadRequest, novoErrosResponse(validacao.Erros))
	case errors.Is(err, domain.ErrNaoEncontrado):
		responderJSON(w, http.StatusNotFound, MensagemResponse{Message: "developer sem dados"})
	default:
		c.log.Error("erro inesperado", "metodo", r.Method, "caminho", r.URL.Path, "erro", err)
		responderJSON(w, http.StatusInternalServerError, MensagemResponse{Message: "erro interno"})
	}
}

// juntarErros soma as duas listas sem repetir um campo já reportado.
func juntarErros(primeiros, depois []domain.ErroCampo) []domain.ErroCampo {
	vistos := map[string]bool{}
	for _, e := range primeiros {
		vistos[e.Campo] = true
	}
	for _, e := range depois {
		if !vistos[e.Campo] {
			primeiros = append(primeiros, e)
		}
	}
	return primeiros
}

func responderJSON(w http.ResponseWriter, status int, corpo any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(corpo)
}
