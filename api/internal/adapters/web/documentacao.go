package web

import "net/http"

// Documentacao serve o openapi.yaml em GET /openapi.yaml.
// A aba Documentação do frontend lê este arquivo e o mostra no Swagger UI.
func Documentacao(spec []byte) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/yaml; charset=utf-8")
		_, _ = w.Write(spec)
	}
}
