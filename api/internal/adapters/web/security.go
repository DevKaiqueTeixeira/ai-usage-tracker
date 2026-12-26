package web

import (
	"log/slog"
	"net/http"
	"strings"
	"time"
)

// CORS libera o navegador a chamar a API vindo das origens permitidas (ex.: o Angular em :4200).
// Sem isso, o navegador bloqueia as respostas, porque o front e a API estão em portas diferentes.
func CORS(origensPermitidas []string) func(http.Handler) http.Handler {
	permitida := map[string]bool{}
	for _, origem := range origensPermitidas {
		permitida[strings.TrimSpace(origem)] = true
	}

	return func(proximo http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origem := r.Header.Get("Origin")
			if origem != "" && permitida[origem] {
				w.Header().Set("Access-Control-Allow-Origin", origem)
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
				w.Header().Set("Access-Control-Max-Age", "600")
				w.Header().Add("Vary", "Origin")
			}

			// Pré-checagem do navegador (preflight): responde aqui, sem chegar na controller.
			if r.Method == http.MethodOptions && r.Header.Get("Access-Control-Request-Method") != "" {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			proximo.ServeHTTP(w, r)
		})
	}
}

// Log registra cada requisição em JSON (método, caminho, status e duração), para investigar problemas.
func Log(log *slog.Logger) func(http.Handler) http.Handler {
	return func(proximo http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			inicio := time.Now()
			gravador := &gravadorStatus{ResponseWriter: w, status: http.StatusOK}
			proximo.ServeHTTP(gravador, r)
			log.Info("requisição",
				"metodo", r.Method,
				"caminho", r.URL.Path,
				"status", gravador.status,
				"duracao_ms", time.Since(inicio).Milliseconds(),
			)
		})
	}
}

// gravadorStatus guarda o status que a controller respondeu, para o log.
type gravadorStatus struct {
	http.ResponseWriter
	status int
}

func (g *gravadorStatus) WriteHeader(status int) {
	g.status = status
	g.ResponseWriter.WriteHeader(status)
}
