package web

import (
	"strings"

	"ai-usage-tracker/api/internal/domain"
)

// ProgramadorRequest é o JSON de POST /developers.
type ProgramadorRequest struct {
	DeveloperID string `json:"developer_id"`
	Name        string `json:"name"`
}

// Validar confere só os campos vazios. Formato e tamanho ficam no service.
func (r ProgramadorRequest) Validar() []domain.ErroCampo {
	var erros []domain.ErroCampo
	if strings.TrimSpace(r.DeveloperID) == "" {
		erros = append(erros, domain.ErroCampo{Campo: "developer_id", Mensagem: "é obrigatório"})
	}
	erros = append(erros, nomeObrigatorio(r.Name)...)
	return erros
}

// AtualizarProgramadorRequest é o JSON de PUT /developers/{developer_id}. O ID vem da URL.
type AtualizarProgramadorRequest struct {
	Name string `json:"name"`
}

func (r AtualizarProgramadorRequest) Validar() []domain.ErroCampo {
	return nomeObrigatorio(r.Name)
}

func nomeObrigatorio(nome string) []domain.ErroCampo {
	if strings.TrimSpace(nome) == "" {
		return []domain.ErroCampo{{Campo: "name", Mensagem: "é obrigatório"}}
	}
	return nil
}

type ProgramadorResponse struct {
	DeveloperID string `json:"developer_id"`
	Name        string `json:"name"`
}

type ListaProgramadoresResponse struct {
	Items []ProgramadorResponse `json:"items"`
}

func novoProgramadorResponse(p domain.Programador) ProgramadorResponse {
	return ProgramadorResponse{DeveloperID: p.ID, Name: p.Nome}
}
