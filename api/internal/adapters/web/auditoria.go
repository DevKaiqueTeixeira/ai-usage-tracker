package web

import (
	"bytes"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"ai-usage-tracker/api/internal/domain"
)

// Auditoria registra cada requisição respondida: método, caminho, status, duração, quem chamou
// e, nos erros, o código e os campos recusados (lidos do próprio corpo de erro).
// O registro vai para a tabela api_logs e aparece na aba Logs → "Requisições da API".
//
// "gravar" é chamado depois da resposta. No main.go ele grava em segundo plano, para a
// requisição não esperar o banco; nos testes ele grava na hora.
func Auditoria(gravar func(domain.RegistroRequisicao)) func(http.Handler) http.Handler {
	return func(proximo http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !deveRegistrar(r) {
				proximo.ServeHTTP(w, r)
				return
			}

			inicio := time.Now()
			gravador := &gravadorResposta{ResponseWriter: w, status: http.StatusOK}
			proximo.ServeHTTP(gravador, r)

			registro := domain.RegistroRequisicao{
				Momento:   inicio.UTC(),
				Metodo:    r.Method,
				Caminho:   r.URL.RequestURI(),
				Status:    gravador.status,
				DuracaoMs: time.Since(inicio).Milliseconds(),
				Origem:    origemDe(r.UserAgent()),
			}
			if gravador.status >= 400 {
				var corpo ErroResponse
				if json.Unmarshal(gravador.corpo.Bytes(), &corpo) == nil {
					registro.Codigo, registro.Mensagem = corpo.Code, corpo.Message
					for _, e := range corpo.Errors {
						registro.Erros = append(registro.Erros, domain.ErroCampo{Campo: e.Field, Mensagem: e.Message})
					}
				}
			}
			gravar(registro)
		})
	}
}

// deveRegistrar deixa de fora o que só faria barulho: a pré-checagem do CORS, o /health
// (o seed e o CI chamam várias vezes esperando a API) e as leituras dos próprios logs.
func deveRegistrar(r *http.Request) bool {
	if r.Method == http.MethodOptions {
		return false
	}
	switch r.URL.Path {
	case "/health", "/request-logs", "/openapi.yaml":
		return r.Method != http.MethodGet
	}
	return true
}

// origemDe classifica quem chamou pelo User-Agent.
func origemDe(agente string) string {
	switch {
	case strings.HasPrefix(agente, "curl/"):
		return "curl"
	case strings.Contains(agente, "Mozilla/"):
		return "navegador"
	default:
		return "outro"
	}
}

// Limite do corpo guardado para ler o código de erro (os erros da API são pequenos).
const limiteCorpoAuditoria = 16 << 10 // 16 KB

// gravadorResposta guarda o status e, nos erros, o começo do corpo.
type gravadorResposta struct {
	http.ResponseWriter
	status int
	corpo  bytes.Buffer
}

func (g *gravadorResposta) WriteHeader(status int) {
	g.status = status
	g.ResponseWriter.WriteHeader(status)
}

func (g *gravadorResposta) Write(b []byte) (int, error) {
	if g.status >= 400 && g.corpo.Len() < limiteCorpoAuditoria {
		g.corpo.Write(b[:min(len(b), limiteCorpoAuditoria-g.corpo.Len())])
	}
	return g.ResponseWriter.Write(b)
}
