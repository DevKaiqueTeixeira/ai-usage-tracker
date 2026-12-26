package domain

import "time"

// RegistroRequisicao é uma requisição que a API respondeu: quem chamou, o quê, o status e,
// nos erros, o código e os campos recusados. Alimenta a aba Logs → "Requisições da API".
type RegistroRequisicao struct {
	ID      string
	Momento time.Time
	Metodo  string
	Caminho string
	Status  int
	// Codigo e Mensagem vêm do corpo de erro da API (ex.: "VALIDATION_ERROR"); vazios no sucesso.
	Codigo   string
	Mensagem string
	Erros    []ErroCampo
	// DuracaoMs é quanto a API levou para responder.
	DuracaoMs int64
	// Origem diz quem chamou, pelo User-Agent: "curl" (seed ou terminal), "navegador" ou "outro".
	Origem string
}
