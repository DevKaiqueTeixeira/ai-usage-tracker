package domain

import (
	"errors"
	"strings"
)

// ErrNaoEncontrado indica que a pessoa desenvolvedora não tem nenhum evento (vira 404).
var ErrNaoEncontrado = errors.New("developer sem dados")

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
