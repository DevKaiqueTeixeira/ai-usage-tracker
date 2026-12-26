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
		responderJSON(w, http.StatusRequestEntityTooLarge, novoErro(CodigoCorpoGrande, "o corpo da requisição passou de 1 MB",
			[]domain.ErroCampo{{Campo: "body", Mensagem: "deve ter no máximo 1 MB"}}))
		return false
	}
	responderJSON(w, http.StatusBadRequest, novoErro(CodigoJSONInvalido, "o corpo da requisição não é um JSON válido",
		[]domain.ErroCampo{{Campo: "body", Mensagem: "JSON inválido"}}))
	return false
}

// responderErro traduz os erros do núcleo em status HTTP e código de erro (codigos_erro.go).
// Vale para todas as controllers.
func responderErro(w http.ResponseWriter, r *http.Request, log *slog.Logger, err error) {
	var validacao *domain.ErroValidacao
	switch {
	case errors.As(err, &validacao):
		responderJSON(w, http.StatusBadRequest, novoErro(CodigoValidacao, "a requisição tem erros de validação", validacao.Erros))
	case errors.Is(err, domain.ErrNaoEncontrado):
		responderJSON(w, http.StatusNotFound, novoErro(CodigoSemDados, "developer sem dados", nil))
	case errors.Is(err, domain.ErrProgramadorNaoEncontrado):
		responderJSON(w, http.StatusNotFound, novoErro(CodigoProgramadorInexistente, domain.ErrProgramadorNaoEncontrado.Error(), nil))
	case errors.Is(err, domain.ErrEventoDuplicado):
		responderJSON(w, http.StatusConflict, novoErro(CodigoEventoDuplicado, "esse event_id já foi gravado",
			[]domain.ErroCampo{{Campo: "event_id", Mensagem: "já foi registrado: o evento não foi gravado de novo"}}))
	case errors.Is(err, domain.ErrProgramadorJaExiste):
		responderJSON(w, http.StatusConflict, novoErro(CodigoProgramadorDuplicado, "esse ID de programador já existe",
			[]domain.ErroCampo{{Campo: "developer_id", Mensagem: "já existe um programador com esse ID"}}))
	default:
		log.Error("erro inesperado", "metodo", r.Method, "caminho", r.URL.Path, "erro", err)
		responderJSON(w, http.StatusInternalServerError, novoErro(CodigoInterno, "erro interno", nil))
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

// MensagemResponse é a resposta de sucesso do /health ({"message": "ok"}).
type MensagemResponse struct {
	Message string `json:"message"`
}

// novoErro monta o corpo de erro (formato em codigos_erro.go).
func novoErro(codigo, mensagem string, campos []domain.ErroCampo) ErroResponse {
	resposta := ErroResponse{Code: codigo, Message: mensagem}
	for _, c := range campos {
		resposta.Errors = append(resposta.Errors, ErroCampoResponse{Field: c.Campo, Message: c.Mensagem})
	}
	return resposta
}
