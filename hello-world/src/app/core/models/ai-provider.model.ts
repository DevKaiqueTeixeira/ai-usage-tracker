export type ProviderId = 'copilot' | 'devin' | 'claude' | 'gpt';

export interface AiModel {
  id: string;
  name: string;
}

export interface AiProvider {
  id: ProviderId;
  name: string;
  description: string;
  models: AiModel[];
}
