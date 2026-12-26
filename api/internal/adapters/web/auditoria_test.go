package web

import (
	"context"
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

// novoServidorComAuditoria monta a API com o registro de requisições gravando na hora.
func novoServidorComAuditoria() http.Handler {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	requisicoes := service.NovoRequisicaoService(memoria.NovoRequisicaoDAO())

	mux := http.NewServeMux()
	NovoEventoController(service.NovoEventoService(memoria.NovoEventoDAO(), time.Now), log).Rotas(mux)
	NovoRequisicaoController(requisicoes, log).Rotas(mux)
	gravar := func(r domain.RegistroRequisicao) { _ = requisicoes.Registrar(context.Background(), r) }
	return Auditoria(gravar)(CORS([]string{"http://localhost:4200"})(Rotas(mux)))
}

func chamar(h http.Handler, metodo, caminho, corpo, agente string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(metodo, caminho, strings.NewReader(corpo))
	req.Header.Set("User-Agent", agente)
	resp := httptest.NewRecorder()
	h.ServeHTTP(resp, req)
	return resp
}

func TestAuditoriaRegistraStatusCodigoECampos(t *testing.T) {
	api := novoServidorComAuditoria()
	valido := `{"event_id":"8f14e45f-ceea-4c6a-a1b2-3d4e5f6a7b8c","developer_id":"dev-123","tool":"devin","quantity":1,"cost_usd":1,"timestamp":"2026-12-01T10:00:00Z"}`

	chamar(api, http.MethodGet, "/health", "", "curl/8.11.1") // fica de fora
	chamar(api, http.MethodPost, "/events", valido, "curl/8.11.1")
	chamar(api, http.MethodPost, "/events", `{"tool":"chatgpt","quantity":0}`, "curl/8.11.1")
	chamar(api, http.MethodPost, "/events", valido, "Mozilla/5.0")
	chamar(api, http.MethodGet, "/developers/dev-123/summary?month=abc", "", "Mozilla/5.0")

	resp := chamar(api, http.MethodGet, "/request-logs", "", "Mozilla/5.0")
	if resp.Code != http.StatusOK {
		t.Fatalf("status = %d", resp.Code)
	}
	var lista ListaRequisicoesResponse
	if err := json.Unmarshal(resp.Body.Bytes(), &lista); err != nil {
		t.Fatal(err)
	}
	if len(lista.Items) != 4 {
		t.Fatalf("registros = %d, esperado 4 (o /health e a própria leitura ficam de fora)", len(lista.Items))
	}

	// Da mais recente para a mais antiga.
	mes, repetido, invalido, criado := lista.Items[0], lista.Items[1], lista.Items[2], lista.Items[3]
	if criado.Status != 201 || criado.Code != "" || criado.Origin != "curl" {
		t.Errorf("evento válido = %+v", criado)
	}
	if invalido.Status != 400 || invalido.Code != CodigoValidacao || len(invalido.Errors) < 2 {
		t.Errorf("evento inválido = %+v", invalido)
	}
	if repetido.Status != 409 || repetido.Code != CodigoEventoDuplicado || repetido.Origin != "navegador" {
		t.Errorf("evento repetido = %+v", repetido)
	}
	if mes.Path != "/developers/dev-123/summary?month=abc" || mes.Errors[0].Field != "month" {
		t.Errorf("mês inválido = %+v", mes)
	}
}

func TestListarRequisicoesComLimiteInvalido(t *testing.T) {
	resp := chamar(novoServidorComAuditoria(), http.MethodGet, "/request-logs?limit=abc", "", "curl/8.11.1")

	if resp.Code != http.StatusBadRequest {
		t.Errorf("status = %d, esperado 400", resp.Code)
	}
}
