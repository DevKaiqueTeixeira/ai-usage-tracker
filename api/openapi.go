// Package api guarda a documentação da API (openapi.yaml) dentro do binário,
// para a própria API servir o arquivo em GET /openapi.yaml, sem depender de pasta nenhuma.
package api

import _ "embed"

//go:embed openapi.yaml
var OpenAPI []byte
