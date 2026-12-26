// Catálogo de erros: cada código que a API pode devolver (campo "code") e cada status HTTP,
// com o título e a mensagem que a tela mostra. É o único lugar com esses textos.
// Os códigos são os mesmos de api/internal/adapters/web/codigos_erro.go.

/** Códigos de erro da API. */
export type CodigoErro =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'PAYLOAD_TOO_LARGE'
  | 'NO_DATA'
  | 'DEVELOPER_NOT_FOUND'
  | 'ROUTE_NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'DUPLICATE_EVENT'
  | 'DEVELOPER_ALREADY_EXISTS'
  | 'DATABASE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

/** O que a tela mostra para um erro. */
export interface MensagemErro {
  titulo: string;
  mensagem: string;
}

/** Mensagem pelo código da API: é a forma mais precisa, porque diz qual erro foi. */
export const MENSAGEM_POR_CODIGO: Record<CodigoErro, MensagemErro> = {
  VALIDATION_ERROR: { titulo: 'Dados inválidos', mensagem: 'A API recusou os dados enviados. Confira os campos abaixo.' },
  INVALID_JSON: { titulo: 'Formato inválido', mensagem: 'O corpo enviado não é um JSON válido.' },
  PAYLOAD_TOO_LARGE: { titulo: 'Envio grande demais', mensagem: 'O corpo da requisição passou do limite de 1 MB.' },
  NO_DATA: { titulo: 'Sem dados', mensagem: 'Essa pessoa ainda não tem eventos registrados.' },
  DEVELOPER_NOT_FOUND: { titulo: 'Programador não encontrado', mensagem: 'Esse programador não está cadastrado.' },
  ROUTE_NOT_FOUND: { titulo: 'Página não encontrada', mensagem: 'A API não tem esse endereço. Confira a URL chamada.' },
  METHOD_NOT_ALLOWED: {
    titulo: 'Ação não permitida',
    mensagem: 'Esse endereço existe, mas não aceita esse tipo de requisição (método HTTP).',
  },
  DUPLICATE_EVENT: { titulo: 'Evento repetido', mensagem: 'Esse evento já foi registrado e não foi gravado de novo.' },
  DEVELOPER_ALREADY_EXISTS: { titulo: 'ID já usado', mensagem: 'Já existe um programador com esse ID.' },
  DATABASE_UNAVAILABLE: {
    titulo: 'Banco indisponível',
    mensagem: 'A API está no ar, mas não conseguiu falar com o DynamoDB.',
  },
  INTERNAL_ERROR: { titulo: 'Erro interno', mensagem: 'Algo deu errado na API. Tente de novo em instantes.' },
};

/** Mensagem pelo status HTTP: usada quando a resposta não traz um código conhecido. */
export const MENSAGEM_POR_STATUS: Record<number, MensagemErro> = {
  0: { titulo: 'Sem conexão', mensagem: 'Não foi possível falar com a API. Confira se ela está rodando.' },
  400: { titulo: 'Requisição inválida', mensagem: 'A API não aceitou o que foi enviado.' },
  404: { titulo: 'Não encontrado', mensagem: 'O que foi pedido não existe na API.' },
  405: { titulo: 'Ação não permitida', mensagem: 'A API não aceita esse método nesse endereço.' },
  409: { titulo: 'Conflito', mensagem: 'Isso já existe na API.' },
  413: { titulo: 'Envio grande demais', mensagem: 'O corpo da requisição é grande demais.' },
  500: { titulo: 'Erro interno', mensagem: 'Algo deu errado na API. Tente de novo em instantes.' },
  503: { titulo: 'Serviço indisponível', mensagem: 'A API está sem acesso ao banco. Tente de novo em instantes.' },
};

/** Para qualquer status fora da lista. */
export const MENSAGEM_DESCONHECIDA: MensagemErro = {
  titulo: 'Erro inesperado',
  mensagem: 'A API respondeu com um erro. Tente de novo em instantes.',
};
