package web

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"ai-usage-tracker/api/internal/domain"
)

// Tamanho máximo do corpo dos POST e PUT, para ninguém mandar um JSON gigante.
const limiteCorpo = 1 << 20 // 1 MB

// lerJSON lê o corpo da requisição no destino. Se der errado, já responde
// (413 para corpo grande demais, 400 para JSON quebrado) e devolve false.
func lerJSON(w http.ResponseWriter, r *http.Request, destino any) bool {
	err := json.NewDecoder(http.MaxBytesReader(w, r.Body, limiteCorpo)).Decode(destino)
	if err == nil {
		return true
	}

	var grandeDemais *http.MaxBytesError
	if errors.As(err, &grandeDemais) {
		responderJSON(w, http.StatusRequestEntityTooLarge, novoErrosResponse([]domain.ErroCampo{
			{Campo: "body", Mensagem: "deve ter no máximo 1 MB"},
		}))
		return false
	}
	responderJSON(w, http.StatusBadRequest, novoErrosResponse([]domain.ErroCampo{
		{Campo: "body", Mensagem: "JSON inválido"},
	}))
	return false
}

// responderErro traduz os erros do núcleo em status HTTP. Vale para todas as controllers.
func responderErro(w http.ResponseWriter, r *http.Request, log *slog.Logger, err error) {
	var validacao *domain.ErroValidacao
	switch {
	case errors.As(err, &validacao):
		responderJSON(w, http.StatusBadRequest, novoErrosResponse(validacao.Erros))
	case errors.Is(err, domain.ErrNaoEncontrado):
		responderJSON(w, http.StatusNotFound, MensagemResponse{Message: "developer sem dados"})
	case errors.Is(err, domain.ErrProgramadorNaoEncontrado):
		responderJSON(w, http.StatusNotFound, MensagemResponse{Message: domain.ErrProgramadorNaoEncontrado.Error()})
	case errors.Is(err, domain.ErrEventoDuplicado):
		responderJSON(w, http.StatusConflict, novoErrosResponse([]domain.ErroCampo{
			{Campo: "event_id", Mensagem: "já foi registrado: o evento não foi gravado de novo"},
		}))
	case errors.Is(err, domain.ErrProgramadorJaExiste):
		responderJSON(w, http.StatusConflict, novoErrosResponse([]domain.ErroCampo{
			{Campo: "developer_id", Mensagem: "já existe um programador com esse ID"},
		}))
	default:
		log.Error("erro inesperado", "metodo", r.Method, "caminho", r.URL.Path, "erro", err)
		responderJSON(w, http.StatusInternalServerError, MensagemResponse{Message: "erro interno"})
	}
}

// comErrosDoDTO junta os "é obrigatório" do DTO com os erros de regra do service,
// para a resposta trazer todos os problemas de uma vez, sem repetir campo.
func comErrosDoDTO(err error, doDTO []domain.ErroCampo) error {
	var validacao *domain.ErroValidacao
	if len(doDTO) > 0 && errors.As(err, &validacao) {
		return &domain.ErroValidacao{Erros: juntarErros(doDTO, validacao.Erros)}
	}
	return err
}

// juntarErros soma as duas listas sem repetir um campo já reportado.
func juntarErros(primeiros, depois []domain.ErroCampo) []domain.ErroCampo {
	vistos := map[string]bool{}
	for _, e := range primeiros {
		vistos[e.Campo] = true
	}
	for _, e := range depois {
		if !vistos[e.Campo] {
			primeiros = append(primeiros, e)
		}
	}
	return primeiros
}

func responderJSON(w http.ResponseWriter, status int, corpo any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(corpo)
}

// ---------- Formatos de erro, comuns a todos os endpoints ----------

type ErroCampoResponse struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

type ErrosResponse struct {
	Errors []ErroCampoResponse `json:"errors"`
}

type MensagemResponse struct {
	Message string `json:"message"`
}

func novoErrosResponse(erros []domain.ErroCampo) ErrosResponse {
	resposta := ErrosResponse{Errors: make([]ErroCampoResponse, len(erros))}
	for i, e := range erros {
		resposta.Errors[i] = ErroCampoResponse{Field: e.Campo, Message: e.Mensagem}
	}
	return resposta
}
