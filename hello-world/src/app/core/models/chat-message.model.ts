import { ProviderId } from './ai-provider.model';

export type MessageRole = 'user' | 'assistant';
export type MessageStatus = 'success' | 'error';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  providerId: ProviderId;
  modelId: string;
  /** Nome do modelo para exibição, ex.: "Opus 5.5". */
  modelName: string;
  status: MessageStatus;
  createdAt: Date;
  /** Em respostas com erro: o prompt original, para permitir "tentar novamente". */
  prompt?: string;
}

export interface ChatRequest {
  prompt: string;
  providerId: ProviderId;
  modelId: string;
}

export interface ChatReply {
  content: string;
}
