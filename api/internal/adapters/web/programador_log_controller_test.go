package web

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/service"
)

// novoServidorCompleto monta os três recursos, como o main.go.
func novoServidorCompleto() http.Handler {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	programadores := memoria.NovoProgramadorDAO(domain.Programador{ID: "dev-123", Nome: "Kaique de Lima"})

	mux := http.NewServeMux()
	NovoEventoController(service.NovoEventoService(memoria.NovoEventoDAO(), time.Now), log).Rotas(mux)
	NovoProgramadorController(service.NovoProgramadorService(programadores), log).Rotas(mux)
	NovoLogController(service.NovoLogService(memoria.NovoLogDAO(), programadores, time.Now), log).Rotas(mux)
	return CORS([]string{"http://localhost:4200"})(Rotas(mux))
}

func TestCRUDDeProgramadores(t *testing.T) {
	api := novoServidorCompleto()

	passos := []struct {
		metodo, caminho, corpo string
		status                 int
	}{
		{http.MethodPost, "/developers", `{"developer_id":"dev-999","name":"Ana Souza"}`, http.StatusCreated},
		{http.MethodPost, "/developers", `{"developer_id":"dev-999","name":"Repetida"}`, http.StatusConflict},
		{http.MethodGet, "/developers/dev-999", "", http.StatusOK},
		{http.MethodPut, "/developers/dev-999", `{"name":"Ana Souza Lima"}`, http.StatusOK},
		{http.MethodPut, "/developers/ninguem", `{"name":"Fulano"}`, http.StatusNotFound},
		{http.MethodDelete, "/developers/dev-999", "", http.StatusNoContent},
		{http.MethodGet, "/developers/dev-999", "", http.StatusNotFound},
		{http.MethodDelete, "/developers/dev-999", "", http.StatusNotFound},
	}
	for _, p := range passos {
		if resp := requisitar(api, p.metodo, p.caminho, p.corpo); resp.Code != p.status {
			t.Fatalf("%s %s: status = %d, esperado %d; corpo = %s", p.metodo, p.caminho, resp.Code, p.status, resp.Body)
		}
	}
}

func TestCriarProgramadorVazioDevolveOsDoisErros(t *testing.T) {
	resp := requisitar(novoServidorCompleto(), http.MethodPost, "/developers", `{"developer_id":" ","name":""}`)

	var erros ErroResponse
	_ = json.Unmarshal(resp.Body.Bytes(), &erros)
	if resp.Code != http.StatusBadRequest || len(erros.Errors) != 2 {
		t.Fatalf("status = %d, erros = %+v", resp.Code, erros.Errors)
	}
}

func TestPostLogEListagem(t *testing.T) {
	api := novoServidorCompleto()
	corpo := `{"developer_id":"dev-123","ai":"GPT","level":"medio","prompt":"Olá","status":"success","tool":"copilot","quantity":2,"unit":"requisições","cost_usd":0.08}`

	if resp := requisitar(api, http.MethodPost, "/logs", corpo); resp.Code != http.StatusCreated {
		t.Fatalf("POST /logs: status = %d, corpo = %s", resp.Code, resp.Body)
	}

	resp := requisitar(api, http.MethodGet, "/logs?developer_id=dev-123", "")
	var lista ListaLogsResponse
	_ = json.Unmarshal(resp.Body.Bytes(), &lista)
	if resp.Code != http.StatusOK || len(lista.Items) != 1 {
		t.Fatalf("status = %d, itens = %d", resp.Code, len(lista.Items))
	}
	if item := lista.Items[0]; item.DeveloperName != "Kaique de Lima" || item.Prompt != "Olá" || item.CostUSD != 0.08 {
		t.Fatalf("item = %+v", item)
	}
}

func TestPostLogVazioDevolveTodosOsObrigatorios(t *testing.T) {
	resp := requisitar(novoServidorCompleto(), http.MethodPost, "/logs", `{}`)

	var erros ErroResponse
	_ = json.Unmarshal(resp.Body.Bytes(), &erros)
	if resp.Code != http.StatusBadRequest || len(erros.Errors) != 5 {
		t.Fatalf("status = %d, erros = %+v", resp.Code, erros.Errors)
	}
}

func TestCorpoGrandeDemaisResponde413(t *testing.T) {
	corpo := `{"developer_id":"dev-123","name":"` + strings.Repeat("a", limiteCorpo) + `"}`

	if resp := requisitar(novoServidorCompleto(), http.MethodPost, "/developers", corpo); resp.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("status = %d", resp.Code)
	}
}

func TestCORSLiberaPutEDelete(t *testing.T) {
	req := httptest.NewRequest(http.MethodOptions, "/developers/dev-123", nil)
	req.Header.Set("Origin", "http://localhost:4200")
	req.Header.Set("Access-Control-Request-Method", http.MethodDelete)
	resp := httptest.NewRecorder()
	novoServidorCompleto().ServeHTTP(resp, req)

	if metodos := resp.Header().Get("Access-Control-Allow-Methods"); !strings.Contains(metodos, "PUT") || !strings.Contains(metodos, "DELETE") {
		t.Fatalf("Allow-Methods = %q", metodos)
	}
}
