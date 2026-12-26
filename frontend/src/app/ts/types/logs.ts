// Tipos dos logs do chat (POST e GET /logs, extra).

import { EffortLevelId, UsageUnit } from './chat';
import { Tool } from './eventos';

/** Uma mensagem do chat, como GET /logs devolve. */
export interface RegistroLog {
  log_id: string;
  developer_id: string;
  /** Nome no momento do envio (continua no log mesmo se o cadastro mudar). */
  developer_name: string;
  ai: string;
  level: EffortLevelId;
  prompt: string;
  status: 'success' | 'error';
  tool?: Tool;
  quantity: number;
  unit?: UsageUnit;
  cost_usd: number;
  event_id?: string;
  /** ISO-8601 com milissegundos, gerado pela API. */
  timestamp: string;
}

/** O que o chat manda em POST /logs (a API completa log_id, nome e horário). */
export type NovoRegistroLog = Omit<RegistroLog, 'log_id' | 'developer_name' | 'timestamp'>;

/** Uma requisição que a API respondeu, como GET /request-logs devolve (tabela api_logs). */
export interface RegistroRequisicao {
  id: string;
  /** ISO-8601 com milissegundos. */
  timestamp: string;
  method: string;
  /** Caminho com a query, ex.: "/developers/dev-123/summary?month=abc". */
  path: string;
  status: number;
  /** Só nos erros: o code da API, ex.: "VALIDATION_ERROR". */
  code?: string;
  message?: string;
  errors?: { field: string; message: string }[];
  duration_ms: number;
  /** Quem chamou, pelo User-Agent: o seed e o terminal aparecem como "curl". */
  origin: 'curl' | 'navegador' | 'outro';
}
