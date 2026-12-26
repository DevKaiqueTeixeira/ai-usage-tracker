package web

import (
	"log/slog"
	"net/http"

	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
)

// ProgramadorController é o CRUD do cadastro de programadores.
type ProgramadorController struct {
	servico ports.ProgramadorServico
	log     *slog.Logger
}

func NovoProgramadorController(servico ports.ProgramadorServico, log *slog.Logger) *ProgramadorController {
	return &ProgramadorController{servico: servico, log: log}
}

// Rotas registra o CRUD. Fica junto de /developers/{id}/events e /summary do case:
// o ID do programador é o mesmo developer_id dos eventos.
func (c *ProgramadorController) Rotas(mux *http.ServeMux) {
	mux.HandleFunc("GET /developers", c.listar)
	mux.HandleFunc("POST /developers", c.criar)
	mux.HandleFunc("GET /developers/{developer_id}", c.buscar)
	mux.HandleFunc("PUT /developers/{developer_id}", c.atualizar)
	mux.HandleFunc("DELETE /developers/{developer_id}", c.excluir)
}

// GET /developers → 200 com a lista em ordem alfabética
func (c *ProgramadorController) listar(w http.ResponseWriter, r *http.Request) {
	lista, err := c.servico.Listar(r.Context())
	if err != nil {
		responderErro(w, r, c.log, err)
		return
	}
	resposta := ListaProgramadoresResponse{Items: make([]ProgramadorResponse, len(lista))}
	for i, p := range lista {
		resposta.Items[i] = novoProgramadorResponse(p)
	}
	responderJSON(w, http.StatusOK, resposta)
}

// POST /developers → 201; 400 com todos os erros; 409 se o ID já existir
func (c *ProgramadorController) criar(w http.ResponseWriter, r *http.Request) {
	var req ProgramadorRequest
	if !lerJSON(w, r, &req) {
		return
	}
	criado, err := c.servico.Criar(r.Context(), domain.Programador{ID: req.DeveloperID, Nome: req.Name})
	if err != nil {
		responderErro(w, r, c.log, comErrosDoDTO(err, req.Validar()))
		return
	}
	c.log.Info("programador cadastrado", "developer_id", criado.ID)
	responderJSON(w, http.StatusCreated, novoProgramadorResponse(criado))
}

// GET /developers/{developer_id} → 200; 404
func (c *ProgramadorController) buscar(w http.ResponseWriter, r *http.Request) {
	p, err := c.servico.Buscar(r.Context(), r.PathValue("developer_id"))
	if err != nil {
		responderErro(w, r, c.log, err)
		return
	}
	responderJSON(w, http.StatusOK, novoProgramadorResponse(p))
}

// PUT /developers/{developer_id} → 200; 400; 404
func (c *ProgramadorController) atualizar(w http.ResponseWriter, r *http.Request) {
	var req AtualizarProgramadorRequest
	if !lerJSON(w, r, &req) {
		return
	}
	atualizado, err := c.servico.Atualizar(r.Context(), domain.Programador{ID: r.PathValue("developer_id"), Nome: req.Name})
	if err != nil {
		responderErro(w, r, c.log, comErrosDoDTO(err, req.Validar()))
		return
	}
	c.log.Info("programador atualizado", "developer_id", atualizado.ID)
	responderJSON(w, http.StatusOK, novoProgramadorResponse(atualizado))
}

// DELETE /developers/{developer_id} → 204; 404
func (c *ProgramadorController) excluir(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("developer_id")
	if err := c.servico.Excluir(r.Context(), id); err != nil {
		responderErro(w, r, c.log, err)
		return
	}
	c.log.Info("programador excluído", "developer_id", id)
	w.WriteHeader(http.StatusNoContent)
}
