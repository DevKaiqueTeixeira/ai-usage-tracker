import { EffortLevelId, UsageUnit } from './ai-provider.model';

export type MessageRole = 'user' | 'assistant';
export type MessageStatus = 'success' | 'error';

/** Quanto uma resposta consumiu. Os campos seguem o evento de consumo do case. */
export interface Usage {
  quantity: number;
  unit: UsageUnit;
  costUsd: number;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  providerId: string;
  /** Nome da IA para exibição, ex.: "Claude". */
  providerName: string;
  level: EffortLevelId;
  status: MessageStatus;
  createdAt: Date;
  /** Só em respostas com sucesso. */
  usage?: Usage;
  /** Em respostas com erro: o prompt original, para permitir reenviar. */
  prompt?: string;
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
