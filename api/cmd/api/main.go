// Ponto de entrada: lê a configuração, monta as peças do hexágono e sobe o servidor HTTP.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"ai-usage-tracker/api"
	"ai-usage-tracker/api/internal/adapters/dynamo"
	"ai-usage-tracker/api/internal/adapters/memoria"
	"ai-usage-tracker/api/internal/adapters/web"
	"ai-usage-tracker/api/internal/domain"
	"ai-usage-tracker/api/internal/ports"
	"ai-usage-tracker/api/internal/service"
)

// programadoresIniciais é o cadastro de partida. No Docker, quem grava estes nomes é o
// infra/localstack/init-aws.sh; aqui eles servem para o modo em memória (go run sem banco).
// Os IDs dev-123, dev-456 e dev-789 são os mesmos do scripts/seed.sh.
var programadoresIniciais = []domain.Programador{
	{ID: "dev-123", Nome: "Kaique de Lima"},
	{ID: "dev-456", Nome: "Evellyn Cristina"},
	{ID: "dev-789", Nome: "Juliano Lanzi"},
	{ID: "dev-012", Nome: "Mariana Elisa"},
}

// repositorios junta os DAOs (portas de saída) dos três recursos.
type repositorios struct {
	eventos       ports.EventoRepositorio
	programadores ports.ProgramadorRepositorio
	logs          ports.LogRepositorio
	requisicoes   ports.RequisicaoRepositorio
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	porta := variavel("PORT", "8080")
	origens := strings.Split(variavel("CORS_ORIGINS", "http://localhost:4200"), ",")

	// Monta de fora para dentro: DAOs (saída) → services (núcleo) → controllers (entrada).
	repos, err := novosRepositorios(log)
	if err != nil {
		log.Error("não foi possível configurar o armazenamento", "erro", err)
		os.Exit(1)
	}

	mux := http.NewServeMux()
	web.NovoEventoController(service.NovoEventoService(repos.eventos, time.Now), log).Rotas(mux)
	web.NovoProgramadorController(service.NovoProgramadorService(repos.programadores), log).Rotas(mux)
	web.NovoLogController(service.NovoLogService(repos.logs, repos.programadores, time.Now), log).Rotas(mux)
	requisicoes := service.NovoRequisicaoService(repos.requisicoes)
	web.NovoRequisicaoController(requisicoes, log).Rotas(mux)
	mux.Handle("GET /openapi.yaml", web.Documentacao(api.OpenAPI))

	// Cada requisição respondida vai para a tabela api_logs (aba Logs → Requisições da API).
	// Grava em segundo plano, para a resposta não esperar o banco.
	gravarRequisicao := func(r domain.RegistroRequisicao) {
		go func() {
			ctx, cancelar := context.WithTimeout(context.Background(), 3*time.Second)
			defer cancelar()
			if err := requisicoes.Registrar(ctx, r); err != nil {
				log.Warn("não foi possível gravar a requisição no api_logs", "erro", err)
			}
		}()
	}
	handler := web.Log(log)(web.Auditoria(gravarRequisicao)(web.CORS(origens)(web.Rotas(mux))))

	// Timeouts: uma conexão lenta ou parada não prende o servidor para sempre.
	servidor := &http.Server{
		Addr:              ":" + porta,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	// Graceful shutdown: o `docker compose down` (ou Ctrl+C) manda SIGTERM/SIGINT.
	// Em vez de cair na hora, a API para de aceitar conexões novas e espera até 10 s
	// as requisições em andamento terminarem.
	sinal, pararDeOuvir := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer pararDeOuvir()

	erroServidor := make(chan error, 1)
	go func() {
		log.Info("API no ar", "porta", porta, "cors_origens", origens)
		erroServidor <- servidor.ListenAndServe()
	}()

	select {
	case err := <-erroServidor:
		if !errors.Is(err, http.ErrServerClosed) {
			log.Error("servidor parou", "erro", err)
			os.Exit(1)
		}
	case <-sinal.Done():
		log.Info("desligando: esperando as requisições em andamento")
		prazo, cancelar := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancelar()
		if err := servidor.Shutdown(prazo); err != nil {
			log.Error("desligamento forçado", "erro", err)
			os.Exit(1)
		}
		log.Info("API desligada")
	}
}

// novosRepositorios escolhe onde guardar os dados:
//   - com DYNAMODB_ENDPOINT definido (Docker / LocalStack): DynamoDB, uma tabela por recurso
//   - sem ele (go run sozinho): memória, e os dados somem ao parar a API
func novosRepositorios(log *slog.Logger) (repositorios, error) {
	endpoint := os.Getenv("DYNAMODB_ENDPOINT")
	if endpoint == "" {
		log.Warn("DYNAMODB_ENDPOINT não definido: usando armazenamento em memória")
		return repositorios{
			eventos:       memoria.NovoEventoDAO(),
			programadores: memoria.NovoProgramadorDAO(programadoresIniciais...),
			logs:          memoria.NovoLogDAO(),
			requisicoes:   memoria.NovoRequisicaoDAO(),
		}, nil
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
		return repositorios{}, err
	}

	tabelaEventos := variavel("DYNAMODB_TABLE", "usage_events")
	tabelaIDs := variavel("DYNAMODB_TABLE_EVENT_IDS", "event_ids")
	tabelaProgramadores := variavel("DYNAMODB_TABLE_DEVELOPERS", "developers")
	tabelaLogs := variavel("DYNAMODB_TABLE_LOGS", "chat_logs")
	tabelaRequisicoes := variavel("DYNAMODB_TABLE_API_LOGS", "api_logs")
	log.Info("usando DynamoDB", "endpoint", endpoint,
		"tabela_eventos", tabelaEventos, "tabela_event_ids", tabelaIDs, "tabela_programadores", tabelaProgramadores, "tabela_logs", tabelaLogs, "tabela_requisicoes", tabelaRequisicoes)

	return repositorios{
		eventos:       dynamo.NovoEventoDAO(cliente, tabelaEventos, tabelaIDs),
		programadores: dynamo.NovoProgramadorDAO(cliente, tabelaProgramadores),
		logs:          dynamo.NovoLogDAO(cliente, tabelaLogs),
		requisicoes:   dynamo.NovoRequisicaoDAO(cliente, tabelaRequisicoes),
	}, nil
}

// variavel lê uma variável de ambiente, com um valor padrão.
func variavel(nome, padrao string) string {
	if valor := os.Getenv(nome); valor != "" {
		return valor
	}
	return padrao
}
