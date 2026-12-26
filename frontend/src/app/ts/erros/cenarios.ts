import { API_URL } from '../endpoints/api';

// Cenários da tela Simular erros: cada um manda de propósito uma requisição errada para a API
// e mostra o status, o código e a mensagem que a tela exibe. Servem para a demonstração do case
// ("um evento inválido recebendo 400") e para conferir que cada erro tem tratamento.

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface CenarioErro {
  id: string;
  titulo: string;
  /** Por que a API recusa. */
  explicacao: string;
  metodo: MetodoHttp;
  url: string;
  /** Corpo enviado (objeto vira JSON; texto vai como está, para simular JSON quebrado). */
  corpo?: unknown;
  /** Mostrado no lugar do corpo quando ele é grande demais para a tela. */
  resumoCorpo?: string;
  /** Manda a mesma requisição uma vez antes, para garantir o conflito (409). */
  repetir?: boolean;
  /** O que se espera da API. */
  statusEsperado: number;
  codigoEsperado: string | null;
}

/** Evento do seed (o primeiro): já existe depois do docker compose up. */
const EVENTO_DO_SEED = {
  event_id: '00000000-0000-4000-8000-000000000001',
  developer_id: 'dev-123',
  tool: 'devin',
  quantity: 2.5,
  cost_usd: 5.63,
  timestamp: '2026-12-22T14:05:00Z',
};

export const CENARIOS_DE_ERRO: CenarioErro[] = [
  {
    id: 'evento-invalido',
    titulo: 'Evento inválido',
    explicacao: 'Todos os campos com problema: a API devolve todos os erros de uma vez, não só o primeiro.',
    metodo: 'POST',
    url: `${API_URL}/events`,
    corpo: { event_id: 'abc', developer_id: '', tool: 'chatgpt', quantity: 0, cost_usd: -1, timestamp: '2099-01-01T00:00:00Z' },
    statusEsperado: 400,
    codigoEsperado: 'VALIDATION_ERROR',
  },
  {
    id: 'json-quebrado',
    titulo: 'JSON quebrado',
    explicacao: 'O corpo nem chega a ser lido como evento: falta fechar a chave.',
    metodo: 'POST',
    url: `${API_URL}/events`,
    corpo: '{"event_id": "8f14e45f"',
    statusEsperado: 400,
    codigoEsperado: 'INVALID_JSON',
  },
  {
    id: 'mes-invalido',
    titulo: 'Parâmetro inválido (month=abc)',
    explicacao: 'O case pede 400 para parâmetros inválidos. O mês precisa ser AAAA-MM.',
    metodo: 'GET',
    url: `${API_URL}/developers/dev-123/summary?month=abc`,
    statusEsperado: 400,
    codigoEsperado: 'VALIDATION_ERROR',
  },
  {
    id: 'limite-invalido',
    titulo: 'Limite acima do máximo (limit=500)',
    explicacao: 'O limit da listagem vai de 1 a 100 (padrão 20).',
    metodo: 'GET',
    url: `${API_URL}/developers/dev-123/events?limit=500`,
    statusEsperado: 400,
    codigoEsperado: 'VALIDATION_ERROR',
  },
  {
    id: 'sem-dados',
    titulo: 'Developer sem dados',
    explicacao: 'O case pede 404 para developer sem eventos. A tela de Consumo mostra isso como "vazio".',
    metodo: 'GET',
    url: `${API_URL}/developers/ninguem/summary`,
    statusEsperado: 404,
    codigoEsperado: 'NO_DATA',
  },
  {
    id: 'programador-inexistente',
    titulo: 'Programador não cadastrado',
    explicacao: 'Outro 404, mas com outro código: o cadastro não tem esse ID.',
    metodo: 'GET',
    url: `${API_URL}/developers/nao-existe`,
    statusEsperado: 404,
    codigoEsperado: 'DEVELOPER_NOT_FOUND',
  },
  {
    id: 'rota-inexistente',
    titulo: 'Página não encontrada',
    explicacao: 'Um endereço que a API não tem. Sem o tratamento, o Go responderia em texto puro.',
    metodo: 'GET',
    url: `${API_URL}/pagina-que-nao-existe`,
    statusEsperado: 404,
    codigoEsperado: 'ROUTE_NOT_FOUND',
  },
  {
    id: 'metodo-errado',
    titulo: 'Método não permitido',
    explicacao: 'A rota /events existe, mas só aceita POST. A resposta diz quais métodos valem (Allow).',
    metodo: 'DELETE',
    url: `${API_URL}/events`,
    statusEsperado: 405,
    codigoEsperado: 'METHOD_NOT_ALLOWED',
  },
  {
    id: 'evento-repetido',
    titulo: 'Evento repetido',
    explicacao: 'O mesmo event_id enviado de novo: não grava nem conta duas vezes no resumo.',
    metodo: 'POST',
    url: `${API_URL}/events`,
    corpo: EVENTO_DO_SEED,
    repetir: true,
    statusEsperado: 409,
    codigoEsperado: 'DUPLICATE_EVENT',
  },
  {
    id: 'programador-repetido',
    titulo: 'Programador com ID repetido',
    explicacao: 'Cadastrar um ID que já existe. O próprio DynamoDB recusa (ConditionExpression).',
    metodo: 'POST',
    url: `${API_URL}/developers`,
    corpo: { developer_id: 'dev-123', name: 'Kaique de Lima' },
    repetir: true,
    statusEsperado: 409,
    codigoEsperado: 'DEVELOPER_ALREADY_EXISTS',
  },
  {
    id: 'corpo-grande',
    titulo: 'Corpo grande demais',
    explicacao: 'A API lê no máximo 1 MB por requisição, para ninguém travar o servidor com um JSON gigante.',
    metodo: 'POST',
    url: `${API_URL}/events`,
    corpo: { developer_id: 'a'.repeat(1_100_000) },
    resumoCorpo: '{ "developer_id": "aaaa… (1,1 milhão de letras)" }',
    statusEsperado: 413,
    codigoEsperado: 'PAYLOAD_TOO_LARGE',
  },
  {
    id: 'api-fora',
    titulo: 'API fora do ar',
    explicacao: 'Uma porta onde nada responde: o navegador nem recebe status (0). É o que a tela mostra se a API cair.',
    metodo: 'GET',
    url: 'http://localhost:1/health',
    statusEsperado: 0,
    codigoEsperado: null,
  },
];
