package domain

import (
	"errors"
	"strings"
)

// ErrNaoEncontrado indica que a pessoa desenvolvedora não tem nenhum evento (vira 404).
var ErrNaoEncontrado = errors.New("developer sem dados")

// ErrEventoDuplicado indica que o event_id já foi gravado antes (vira 409).
// O evento repetido não é gravado de novo, então não conta duas vezes no resumo.
var ErrEventoDuplicado = errors.New("evento já registrado")

// PaginaEventos é uma página da listagem de eventos.
// Proximo é a chave do último evento da página, para pedir a seguinte; vazio = acabou.
type PaginaEventos struct {
	Eventos []Evento
	Proximo string
}

// ErroCampo é um problema em um campo da entrada.
type ErroCampo struct {
	Campo    string
	Mensagem string
}

// ErroValidacao junta todos os problemas encontrados de uma vez (vira 400).
// O case pede que a API devolva todos os erros, não só o primeiro.
type ErroValidacao struct {
	Erros []ErroCampo
}

func (e *ErroValidacao) Error() string {
	partes := make([]string, len(e.Erros))
	for i, erro := range e.Erros {
		partes[i] = erro.Campo + ": " + erro.Mensagem
	}
	return "validação falhou: " + strings.Join(partes, "; ")
}
