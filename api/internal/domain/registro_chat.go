package domain

import "time"

// StatusChat diz se a IA respondeu ou falhou.
type StatusChat string

const (
	StatusSucesso StatusChat = "success"
	StatusErro    StatusChat = "error"
)

func (s StatusChat) Valido() bool {
	return s == StatusSucesso || s == StatusErro
}

// Niveis de esforço aceitos no chat.
var Niveis = []string{"baixo", "medio", "alto"}

// RegistroChat é uma linha do log do chat: o que foi digitado, por quem, em qual IA,
// quanto custou e quando. Cada registro pertence a um programador (DeveloperID).
type RegistroChat struct {
	ID          string
	DeveloperID string
	// DeveloperNome é o nome no momento do envio. Fica guardado para o log continuar
	// legível mesmo se o programador for renomeado ou excluído depois.
	DeveloperNome string
	IA            string
	Nivel         string
	Prompt        string
	Status        StatusChat
	// Ferramenta, Quantidade, Unidade, CustoUSD e EventID só vêm preenchidos quando
	// a IA respondeu e o consumo foi gravado como evento.
	Ferramenta string
	Quantidade float64
	Unidade    string
	CustoUSD   float64
	EventID    string
	Timestamp  time.Time
}
