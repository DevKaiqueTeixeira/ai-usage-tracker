package domain

import "errors"

// Programador é uma pessoa desenvolvedora cadastrada. O ID é o mesmo developer_id
// usado nos eventos e nos logs do chat: é ele que liga uma coisa à outra.
type Programador struct {
	ID   string
	Nome string
}

var (
	// ErrProgramadorNaoEncontrado: não existe programador com esse ID (vira 404).
	ErrProgramadorNaoEncontrado = errors.New("programador não encontrado")
	// ErrProgramadorJaExiste: já existe um programador com esse ID (vira 409).
	ErrProgramadorJaExiste = errors.New("já existe um programador com esse ID")
)
