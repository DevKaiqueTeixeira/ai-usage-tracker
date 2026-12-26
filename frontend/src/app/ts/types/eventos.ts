// Tipos dos eventos de consumo, no mesmo formato da API do case
// (POST /events, GET /developers/{id}/events e GET /developers/{id}/summary).

/** Ferramentas aceitas pela API do case. */
export type Tool = 'devin' | 'copilot' | 'bedrock';

/** Um evento de consumo, como a API grava e devolve. */
export interface UsageEvent {
  event_id: string;
  developer_id?: string;
  tool: Tool;
  quantity: number;
  cost_usd: number;
  /** ISO-8601, ex.: "2026-12-15T10:30:00Z". */
  timestamp: string;
}

/** Totais de uma ferramenta dentro do resumo do mês. */
export interface ToolSummary {
  quantity: number;
  cost_usd: number;
  events: number;
}

/** Resposta de GET /developers/{id}/summary?month=YYYY-MM. */
export interface Summary {
  developer_id: string;
  month: string;
  total_cost_usd: number;
  total_events: number;
  by_tool: Partial<Record<Tool, ToolSummary>>;
  /** Momento do evento mais recente do mês; null se não houver eventos. */
  last_activity: string | null;
}

/** Resposta de GET /developers/{id}/events?limit=N. */
export interface EventsResponse {
  items: UsageEvent[];
  /** Só vem quando há mais eventos: mande de volta em ?next_token= para a próxima página. */
  next_token?: string;
}
