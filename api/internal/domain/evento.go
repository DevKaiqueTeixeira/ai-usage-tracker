// Package domain é o centro do hexágono: as entidades e as regras do negócio.
// Não depende de HTTP, banco ou qualquer biblioteca de fora.
package domain

import "time"

// Ferramenta é uma das ferramentas de IA aceitas pelo case.
type Ferramenta string

const (
	Devin   Ferramenta = "devin"   // consumo em ACUs
	Copilot Ferramenta = "copilot" // consumo em requisições
	Bedrock Ferramenta = "bedrock" // consumo em tokens
)

// Ferramentas lista as ferramentas aceitas, na ordem usada nas mensagens de erro.
var Ferramentas = []Ferramenta{Devin, Copilot, Bedrock}

// Valida diz se a ferramenta é uma das aceitas.
func (f Ferramenta) Valida() bool {
	for _, aceita := range Ferramentas {
		if f == aceita {
			return true
		}
	}
	return false
}

// Evento é um registro de consumo de uma ferramenta de IA (a "classe" com os campos do case).
type Evento struct {
	EventID     string
	DeveloperID string
	Tool        Ferramenta
	Quantity    float64
	CostUSD     float64
	Timestamp   time.Time
}
