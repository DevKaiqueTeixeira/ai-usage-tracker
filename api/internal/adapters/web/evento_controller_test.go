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
	"ai-usage-tracker/api/internal/service"
)

// novoServidor monta a API inteira (com DAO em memória), igual ao main.go.
func novoServidor() http.Handler {
	agora := func() time.Time { return time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC) }
	servico := service.NovoEventoService(memoria.NovoEventoDAO(), agora)
	log := slog.New(slog.NewTextHandler(io.Discard, nil))

	mux := http.NewServeMux()
	NovoEventoController(servico, log).Rotas(mux)
	return CORS([]string{"http://localhost:4200"})(Rotas(mux))
}

func requisitar(h http.Handler, metodo, caminho, corpo string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(metodo, caminho, strings.NewReader(corpo))
	resp := httptest.NewRecorder()
	h.ServeHTTP(resp, req)
	return resp
}

const eventoDoCase = `{
  "event_id": "8f14e45f-ceea-4c6a-a1b2-3d4e5f6a7b8c",
  "developer_id": "dev-123",
  "tool": "devin",
  "quantity": 12.5,
  "cost_usd": 28.13,
  "timestamp": "2026-12-15T10:30:00Z"
}`

func TestPostEventoValidoResponde201(t *testing.T) {
	resp := requisitar(novoServidor(), http.MethodPost, "/events", eventoDoCase)

	if resp.Code != http.StatusCreated {
		t.Fatalf("status = %d, corpo = %s", resp.Code, resp.Body)
	}
}

func TestPostEventoInvalidoDevolveTodosOsErros(t *testing.T) {
	// Sem developer_id e cost_usd (vazios, DTO) + tool e quantity inválidos (regras, service).
	corpo := `{"event_id":"8f14e45f-ceea-4c6a-a1b2-3d4e5f6a7b8c","tool":"chatgpt","quantity":0,"timestamp":"2026-12-15T10:30:00Z"}`

	resp := requisitar(novoServidor(), http.MethodPost, "/events", corpo)

	if resp.Code != http.StatusBadRequest {
		t.Fatalf("status = %d", resp.Code)
	}
	var erros ErroResponse
	if err := json.Unmarshal(resp.Body.Bytes(), &erros); err != nil {
		t.Fatal(err)
	}
	got := map[string]string{}
	for _, e := range erros.Errors {
		got[e.Field] = e.Message
	}
	want := map[string]string{
		"developer_id": "é obrigatório",
		"cost_usd":     "é obrigatório",
		"tool":         "deve ser um de: devin, copilot, bedrock",
		"quantity":     "deve ser maior que 0",
	}
	if len(got) != len(want) {
		t.Fatalf("erros = %v, esperado %v", got, want)
	}
	for campo, mensagem := range want {
		if got[campo] != mensagem {
			t.Fatalf("erro de %s = %q, esperado %q", campo, got[campo], mensagem)
		}
	}
}

func TestCampoVazioNaoRepeteErroDeRegra(t *testing.T) {
	// quantity ausente: só "é obrigatório", sem também "deve ser maior que 0".
	corpo := strings.Replace(eventoDoCase, `"quantity": 12.5,`, "", 1)

	resp := requisitar(novoServidor(), http.MethodPost, "/events", corpo)

	var erros ErroResponse
	_ = json.Unmarshal(resp.Body.Bytes(), &erros)
	if len(erros.Errors) != 1 || erros.Errors[0].Message != "é obrigatório" {
		t.Fatalf("erros = %+v", erros.Errors)
	}
}

func TestJSONQuebradoResponde400(t *testing.T) {
	if resp := requisitar(novoServidor(), http.MethodPost, "/events", `{"event_id":`); resp.Code != http.StatusBadRequest {
		t.Fatalf("status = %d", resp.Code)
	}
}

func TestFluxoGravarEConsultar(t *testing.T) {
	h := novoServidor()
	requisitar(h, http.MethodPost, "/events", eventoDoCase)

	resumo := requisitar(h, http.MethodGet, "/developers/dev-123/summary?month=2026-12", "")
	if resumo.Code != http.StatusOK || !strings.Contains(resumo.Body.String(), `"total_cost_usd":28.13`) {
		t.Fatalf("resumo: status %d, corpo %s", resumo.Code, resumo.Body)
	}

	eventos := requisitar(h, http.MethodGet, "/developers/dev-123/events?limit=5", "")
	if eventos.Code != http.StatusOK || !strings.Contains(eventos.Body.String(), `"items":[`) {
		t.Fatalf("eventos: status %d, corpo %s", eventos.Code, eventos.Body)
	}
}

func TestStatusDeErroDasConsultas(t *testing.T) {
	h := novoServidor()
	requisitar(h, http.MethodPost, "/events", eventoDoCase)

	casos := map[string]int{
		"/developers/ninguem/summary":           http.StatusNotFound,
		"/developers/ninguem/events":            http.StatusNotFound,
		"/developers/dev-123/summary?month=abc": http.StatusBadRequest,
		"/developers/dev-123/events?limit=abc":  http.StatusBadRequest,
		"/developers/dev-123/events?limit=0":    http.StatusBadRequest,
		"/developers/dev-123/events?limit=101":  http.StatusBadRequest,
		"/health":                               http.StatusOK,
	}
	for caminho, esperado := range casos {
		if resp := requisitar(h, http.MethodGet, caminho, ""); resp.Code != esperado {
			t.Errorf("%s: status %d, esperado %d", caminho, resp.Code, esperado)
		}
	}
}

func TestCORSLiberaSoAOrigemConfigurada(t *testing.T) {
	h := novoServidor()

	// Preflight do navegador vindo do Angular: liberado.
	req := httptest.NewRequest(http.MethodOptions, "/events", nil)
	req.Header.Set("Origin", "http://localhost:4200")
	req.Header.Set("Access-Control-Request-Method", "POST")
	resp := httptest.NewRecorder()
	h.ServeHTTP(resp, req)
	if resp.Code != http.StatusNoContent || resp.Header().Get("Access-Control-Allow-Origin") != "http://localhost:4200" {
		t.Fatalf("preflight: status %d, allow-origin %q", resp.Code, resp.Header().Get("Access-Control-Allow-Origin"))
	}

	// Outra origem: a API responde, mas sem o cabeçalho, então o navegador bloqueia.
	req = httptest.NewRequest(http.MethodGet, "/health", nil)
	req.Header.Set("Origin", "http://site-qualquer.com")
	resp = httptest.NewRecorder()
	h.ServeHTTP(resp, req)
	if resp.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("origem não configurada não deveria ser liberada")
	}
}

func TestEventoDuplicadoResponde409(t *testing.T) {
	h := novoServidor()
	if resp := requisitar(h, http.MethodPost, "/events", eventoDoCase); resp.Code != http.StatusCreated {
		t.Fatalf("primeiro envio: status %d", resp.Code)
	}

	resp := requisitar(h, http.MethodPost, "/events", eventoDoCase)
	if resp.Code != http.StatusConflict || !strings.Contains(resp.Body.String(), `"field":"event_id"`) {
		t.Fatalf("segundo envio: status %d, corpo %s", resp.Code, resp.Body)
	}

	resumo := requisitar(h, http.MethodGet, "/developers/dev-123/summary?month=2026-12", "")
	if !strings.Contains(resumo.Body.String(), `"total_events":1`) {
		t.Fatalf("o duplicado contou no resumo: %s", resumo.Body)
	}
}

func TestPaginacaoComNextToken(t *testing.T) {
	h := novoServidor()
	for i, dia := range []string{"01", "02", "03"} {
		corpo := `{"event_id":"00000000-0000-4000-8000-00000000000` + string(rune('1'+i)) +
			`","developer_id":"dev-123","tool":"copilot","quantity":1,"cost_usd":0.04,"timestamp":"2026-12-` + dia + `T10:00:00Z"}`
		if resp := requisitar(h, http.MethodPost, "/events", corpo); resp.Code != http.StatusCreated {
			t.Fatalf("gravar dia %s: %d %s", dia, resp.Code, resp.Body)
		}
	}

	var pagina struct {
		Items []struct {
			Timestamp string `json:"timestamp"`
		} `json:"items"`
		NextToken string `json:"next_token"`
	}
	ler := func(caminho string) {
		t.Helper()
		resp := requisitar(h, http.MethodGet, caminho, "")
		if resp.Code != http.StatusOK {
			t.Fatalf("%s: status %d, corpo %s", caminho, resp.Code, resp.Body)
		}
		pagina.NextToken = ""
		if err := json.Unmarshal(resp.Body.Bytes(), &pagina); err != nil {
			t.Fatal(err)
		}
	}

	ler("/developers/dev-123/events?limit=2")
	if len(pagina.Items) != 2 || pagina.NextToken == "" {
		t.Fatalf("primeira página: %+v", pagina)
	}
	ler("/developers/dev-123/events?limit=2&next_token=" + pagina.NextToken)
	if len(pagina.Items) != 1 || pagina.Items[0].Timestamp != "2026-12-01T10:00:00Z" || pagina.NextToken != "" {
		t.Fatalf("segunda página: %+v", pagina)
	}

	if resp := requisitar(h, http.MethodGet, "/developers/dev-123/events?next_token=lixo", ""); resp.Code != http.StatusBadRequest {
		t.Fatalf("token inválido deveria dar 400, deu %d", resp.Code)
	}
}
