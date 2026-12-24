// Ponto de entrada: lê a configuração, monta as peças do hexágono e sobe o servidor HTTP.
package main

import (
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"

	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/adapters/web"
	"ai-usage-tracker/api/internal/service"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	porta := variavel("PORT", "8080")
	origens := strings.Split(variavel("CORS_ORIGINS", "http://localhost:4200"), ",")

	// Monta de fora para dentro: DAO (saída) → service (núcleo) → controller (entrada).
	dao := memoria.NovoEventoDAO()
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

// variavel lê uma variável de ambiente, com um valor padrão.
func variavel(nome, padrao string) string {
	if valor := os.Getenv(nome); valor != "" {
		return valor
	}
	return padrao
}
