package web

import "net/http"

// Códigos de erro da API. Toda resposta de erro traz um deles no campo "code", junto com o
// status HTTP e uma "message". Os erros de validação continuam com a lista "errors" do case:
//
//	{"code": "VALIDATION_ERROR", "message": "...", "errors": [{"field": "...", "message": "..."}]}
//
// O status diz a "família" do erro (400, 404, 409...); o code diz qual erro foi, para o
// frontend escolher a mensagem certa sem depender do texto. Ex.: dois 404 diferentes
// (developer sem dados e rota inexistente) têm códigos diferentes.
const (
	CodigoValidacao              = "VALIDATION_ERROR"         // 400: campos inválidos (lista em "errors")
	CodigoJSONInvalido           = "INVALID_JSON"             // 400: o corpo não é um JSON válido
	CodigoCorpoGrande            = "PAYLOAD_TOO_LARGE"        // 413: corpo acima de 1 MB
	CodigoSemDados               = "NO_DATA"                  // 404: developer sem eventos
	CodigoProgramadorInexistente = "DEVELOPER_NOT_FOUND"      // 404: programador não cadastrado
	CodigoRotaInexistente        = "ROUTE_NOT_FOUND"          // 404: endereço que a API não tem
	CodigoMetodoNaoPermitido     = "METHOD_NOT_ALLOWED"       // 405: rota existe, mas não com esse método
	CodigoEventoDuplicado        = "DUPLICATE_EVENT"          // 409: event_id já gravado
	CodigoProgramadorDuplicado   = "DEVELOPER_ALREADY_EXISTS" // 409: ID de programador já usado
	CodigoBancoIndisponivel      = "DATABASE_UNAVAILABLE"     // 503: o DynamoDB não respondeu
	CodigoInterno                = "INTERNAL_ERROR"           // 500: erro inesperado (detalhe só no log)
)

// ErroResponse é o corpo de toda resposta de erro.
type ErroResponse struct {
	Code    string              `json:"code"`
	Message string              `json:"message"`
	Errors  []ErroCampoResponse `json:"errors,omitempty"`
}

// ErroCampoResponse é um problema num campo, no formato do case.
type ErroCampoResponse struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// Rotas trata os endereços que não existem, que por padrão o Go responde em texto puro:
// rota desconhecida vira 404 ROUTE_NOT_FOUND e método errado vira 405 METHOD_NOT_ALLOWED,
// os dois no mesmo JSON dos outros erros.
func Rotas(mux *http.ServeMux) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, padrao := mux.Handler(r); padrao != "" {
			mux.ServeHTTP(w, r)
			return
		}
		if permitidos := metodosDaRota(mux, r); len(permitidos) > 0 {
			w.Header().Set("Allow", juntar(permitidos))
			responderJSON(w, http.StatusMethodNotAllowed, ErroResponse{
				Code:    CodigoMetodoNaoPermitido,
				Message: r.Method + " não é aceito em " + r.URL.Path + ". Use: " + juntar(permitidos),
			})
			return
		}
		responderJSON(w, http.StatusNotFound, ErroResponse{
			Code:    CodigoRotaInexistente,
			Message: "a API não tem o endereço " + r.Method + " " + r.URL.Path,
		})
	})
}

// metodosDaRota testa a mesma URL com outros métodos para descobrir quais ela aceita.
func metodosDaRota(mux *http.ServeMux, r *http.Request) []string {
	var aceitos []string
	for _, metodo := range []string{http.MethodGet, http.MethodPost, http.MethodPut, http.MethodDelete} {
		teste := r.Clone(r.Context())
		teste.Method = metodo
		if _, padrao := mux.Handler(teste); padrao != "" {
			aceitos = append(aceitos, metodo)
		}
	}
	return aceitos
}

func juntar(itens []string) string {
	texto := ""
	for i, item := range itens {
		if i > 0 {
			texto += ", "
		}
		texto += item
	}
	return texto
}
