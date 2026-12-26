// Package web é o adaptador de entrada HTTP. Um par controller + DTO por recurso:
//
//	evento_*      → endpoints do case (/events, /developers/{id}/events e /summary, /health)
//	programador_* → CRUD de programadores (/developers)
//	log_*         → logs do chat (/logs)
//
// respostas.go tem o que é comum (ler JSON, traduzir erros) e security.go, CORS e log.
package web

import (
	"log/slog"
	"net/http"
	"strconv"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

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
	if !lerJSON(w, r, &req) {
		return
	}

	// O case pede todos os erros de uma vez: junta os vazios (DTO) com as regras (service).
	cmd := req.ParaComando()
	erros := juntarErros(req.Validar(), c.servico.Validar(cmd))
	if len(erros) > 0 {
		responderJSON(w, http.StatusBadRequest, novoErro(CodigoValidacao, "a requisição tem erros de validação", erros))
		return
	}

	evento, err := c.servico.Registrar(r.Context(), cmd)
	if err != nil {
		c.responderErro(w, r, err)
		return
	}
	responderJSON(w, http.StatusCreated, novoEventoResponse(evento))
}

// GET /developers/{developer_id}/events?limit=20&next_token=...
func (c *EventoController) listarEventos(w http.ResponseWriter, r *http.Request) {
	limite := 0 // 0 = padrão do service
	if texto := r.URL.Query().Get("limit"); texto != "" {
		numero, err := strconv.Atoi(texto)
		if err != nil {
			responderJSON(w, http.StatusBadRequest, novoErro(CodigoValidacao, "a requisição tem erros de validação", []domain.ErroCampo{
				{Campo: "limit", Mensagem: "deve ser um inteiro entre 1 e 100"},
			}))
			return
		}
		if numero == 0 {
			numero = -1 // "limit=0" é inválido, não "use o padrão"
		}
		limite = numero
	}

	depoisDe := ""
	if token := r.URL.Query().Get("next_token"); token != "" {
		chave, ok := decodificarToken(token)
		if !ok {
			responderJSON(w, http.StatusBadRequest, novoErro(CodigoValidacao, "a requisição tem erros de validação", []domain.ErroCampo{
				{Campo: "next_token", Mensagem: "inválido: use o next_token devolvido pela página anterior"},
			}))
			return
		}
		depoisDe = chave
	}

	pagina, err := c.servico.ListarEventos(r.Context(), r.PathValue("developer_id"), limite, depoisDe)
	if err != nil {
		c.responderErro(w, r, err)
		return
	}

	resposta := ListaEventosResponse{
		Items:     make([]EventoResponse, len(pagina.Eventos)),
		NextToken: codificarToken(pagina.Proximo),
	}
	for i, e := range pagina.Eventos {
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
		responderJSON(w, http.StatusServiceUnavailable, novoErro(CodigoBancoIndisponivel, "armazenamento indisponível", nil))
		return
	}
	responderJSON(w, http.StatusOK, MensagemResponse{Message: "ok"})
}

func (c *EventoController) responderErro(w http.ResponseWriter, r *http.Request, err error) {
	responderErro(w, r, c.log, err)
}
