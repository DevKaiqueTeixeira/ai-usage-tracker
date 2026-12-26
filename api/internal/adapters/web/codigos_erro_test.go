package web

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

// Cada erro da API tem o status HTTP certo e o código que o frontend usa para escolher a mensagem.
func TestCadaErroTemStatusECodigo(t *testing.T) {
	evento := `{"event_id":"8f14e45f-ceea-4c6a-a1b2-3d4e5f6a7b8c","developer_id":"dev-123","tool":"devin","quantity":1,"cost_usd":1,"timestamp":"2026-12-01T10:00:00Z"}`
	api := novoServidorCompleto()
	if resp := requisitar(api, http.MethodPost, "/events", evento); resp.Code != http.StatusCreated {
		t.Fatalf("preparação: status = %d", resp.Code)
	}

	casos := []struct {
		nome, metodo, caminho, corpo string
		status                       int
		codigo                       string
	}{
		{"evento inválido", http.MethodPost, "/events", `{"tool":"chatgpt"}`, 400, CodigoValidacao},
		{"JSON quebrado", http.MethodPost, "/events", `{`, 400, CodigoJSONInvalido},
		{"corpo grande demais", http.MethodPost, "/events", `{"developer_id":"` + strings.Repeat("a", 1<<20) + `"}`, 413, CodigoCorpoGrande},
		{"mês inválido", http.MethodGet, "/developers/dev-123/summary?month=abc", "", 400, CodigoValidacao},
		{"developer sem dados", http.MethodGet, "/developers/ninguem/summary", "", 404, CodigoSemDados},
		{"programador não cadastrado", http.MethodGet, "/developers/nao-existe", "", 404, CodigoProgramadorInexistente},
		{"evento repetido", http.MethodPost, "/events", evento, 409, CodigoEventoDuplicado},
		{"programador repetido", http.MethodPost, "/developers", `{"developer_id":"dev-123","name":"Outro"}`, 409, CodigoProgramadorDuplicado},
		{"rota inexistente", http.MethodGet, "/nao-existe", "", 404, CodigoRotaInexistente},
		{"método não permitido", http.MethodDelete, "/events", "", 405, CodigoMetodoNaoPermitido},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			resp := requisitar(api, c.metodo, c.caminho, c.corpo)

			if resp.Code != c.status {
				t.Errorf("status = %d, esperado %d (corpo: %s)", resp.Code, c.status, resp.Body.String())
			}
			var corpo ErroResponse
			if err := json.Unmarshal(resp.Body.Bytes(), &corpo); err != nil {
				t.Fatalf("o erro não veio em JSON: %v (%s)", err, resp.Body.String())
			}
			if corpo.Code != c.codigo {
				t.Errorf("code = %q, esperado %q", corpo.Code, c.codigo)
			}
			if corpo.Message == "" {
				t.Error("message veio vazia")
			}
		})
	}
}

func TestMetodoNaoPermitidoInformaOsAceitos(t *testing.T) {
	resp := requisitar(novoServidorCompleto(), http.MethodDelete, "/events", "")

	if allow := resp.Header().Get("Allow"); allow != "POST" {
		t.Errorf("Allow = %q, esperado POST", allow)
	}
}
