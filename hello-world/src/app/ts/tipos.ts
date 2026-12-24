// Tipos usados no app. Os campos de consumo seguem o evento do case
// (quantity, cost_usd), para combinar com a API quando ela existir.

/** Unidade de consumo de cada IA (como no case: ACUs, requisições ou tokens). */
export type UsageUnit = 'ACUs' | 'requisições' | 'tokens';

export interface AiProvider {
  id: string;
  name: string;
  /** Empresa dona da IA. */
  vendor: string;
  unit: UsageUnit;
  /** Preço simulado, em dólar, de uma unidade de consumo no nível médio. */
  costPerUnit: number;
  /** Ferramenta do case em que o consumo é gravado na API (devin, copilot ou bedrock). */
  tool: Tool;
}

/** Nível de esforço: quanto mais alto, mais a IA "pensa" e mais consome. */
export type EffortLevelId = 'baixo' | 'medio' | 'alto';

export interface EffortLevel {
  id: EffortLevelId;
  name: string;
  /** Multiplica o consumo simulado (baixo gasta menos, alto gasta mais). */
  multiplier: number;
}

/** Quanto uma resposta consumiu. */
export interface Usage {
  quantity: number;
  unit: UsageUnit;
  costUsd: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  providerId: string;
  /** Nome da IA para exibição, ex.: "Claude". */
  providerName: string;
  level: EffortLevelId;
  status: 'success' | 'error';
  createdAt: Date;
  /** Só em respostas com sucesso. */
  usage?: Usage;
  /** Em respostas com erro: o prompt original, para permitir reenviar. */
  prompt?: string;
  /** Em respostas com sucesso: o resultado da gravação do evento na API. */
  registro?: RegistroApi;
}

/** Se o POST /events deu certo, e para qual developer. */
export interface RegistroApi {
  status: 'ok' | 'erro';
  mensagem: string;
}

export interface ChatRequest {
  prompt: string;
  providerId: string;
  level: EffortLevelId;
}

export interface ChatReply {
  content: string;
  usage: Usage;
}

// ---------- Consumo (mesmo formato da API do case) ----------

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
}
