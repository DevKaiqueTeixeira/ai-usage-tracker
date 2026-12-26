package web

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"ai-usage-tracker/api"
)

func TestDocumentacaoServeOOpenAPI(t *testing.T) {
	mux := http.NewServeMux()
	mux.Handle("GET /openapi.yaml", Documentacao(api.OpenAPI))
	resp := httptest.NewRecorder()

	mux.ServeHTTP(resp, httptest.NewRequest(http.MethodGet, "/openapi.yaml", nil))

	if resp.Code != http.StatusOK {
		t.Fatalf("status = %d, esperado 200", resp.Code)
	}
	if tipo := resp.Header().Get("Content-Type"); !strings.HasPrefix(tipo, "application/yaml") {
		t.Errorf("Content-Type = %q, esperado application/yaml", tipo)
	}
	corpo := resp.Body.String()
	for _, trecho := range []string{"openapi: 3.0.3", "/events:", "/developers/{developer_id}/summary:"} {
		if !strings.Contains(corpo, trecho) {
			t.Errorf("o openapi.yaml servido não tem %q", trecho)
		}
	}
}
