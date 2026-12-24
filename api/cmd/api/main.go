// Ponto de entrada: lê a configuração, monta as peças do hexágono e sobe o servidor HTTP.
package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"

	"ai-usage-tracker/api/internal/adapters/dynamo"
	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/adapters/web"
	"ai-usage-tracker/api/internal/ports"
	"ai-usage-tracker/api/internal/service"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	porta := variavel("PORT", "8080")
	origens := strings.Split(variavel("CORS_ORIGINS", "http://localhost:4200"), ",")

	// Monta de fora para dentro: DAO (saída) → service (núcleo) → controller (entrada).
	dao, err := novoDAO(log)
	if err != nil {
		log.Error("não foi possível configurar o armazenamento", "erro", err)
		os.Exit(1)
	}
	servico := service.NovoEventoService(dao, time.Now)
	controller := web.NovoEventoController(servico, log)

	mux := http.NewServeMux()
	controller.Rotas(mux)
	handler := web.Log(log)(web.CORS(origens)(mux))

	servidor := &http.Server{
		Addr:              ":" + porta,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Info("API no ar", "porta", porta, "cors_origens", origens)
	if err := servidor.ListenAndServe(); err != nil {
		log.Error("servidor parou", "erro", err)
		os.Exit(1)
	}
}

// novoDAO escolhe onde guardar os eventos:
//   - com DYNAMODB_ENDPOINT definido (Docker / LocalStack): DynamoDB
//   - sem ele (go run sozinho): memória, e os dados somem ao parar a API
func novoDAO(log *slog.Logger) (ports.EventoRepositorio, error) {
	endpoint := os.Getenv("DYNAMODB_ENDPOINT")
	if endpoint == "" {
		log.Warn("DYNAMODB_ENDPOINT não definido: usando armazenamento em memória")
		return memoria.NovoEventoDAO(), nil
	}

	ctx, cancelar := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelar()
	cliente, err := dynamo.NovoCliente(ctx, dynamo.Config{
		Endpoint:    endpoint,
		Regiao:      variavel("AWS_REGION", "us-east-1"),
		ChaveAcesso: variavel("AWS_ACCESS_KEY_ID", "test"),
		Segredo:     variavel("AWS_SECRET_ACCESS_KEY", "test"),
	})
	if err != nil {
		return nil, err
	}

	tabela := variavel("DYNAMODB_TABLE", "usage_events")
	log.Info("usando DynamoDB", "endpoint", endpoint, "tabela", tabela)
	return dynamo.NovoEventoDAO(cliente, tabela), nil
}

// variavel lê uma variável de ambiente, com um valor padrão.
func variavel(nome, padrao string) string {
	if valor := os.Getenv(nome); valor != "" {
		return valor
	}
	return padrao
}
