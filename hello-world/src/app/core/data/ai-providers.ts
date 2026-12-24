import { AiProvider, EffortLevel, EffortLevelId } from '../models/ai-provider.model';

/** As IAs disponíveis no chat. Preços são inventados. */
export const AI_PROVIDERS: AiProvider[] = [
  { id: 'gpt', name: 'GPT', vendor: 'OpenAI', unit: 'tokens', costPerUnit: 0.00001 },
  { id: 'claude', name: 'Claude', vendor: 'Anthropic', unit: 'tokens', costPerUnit: 0.000015 },
  { id: 'devin', name: 'Devin', vendor: 'Cognition', unit: 'ACUs', costPerUnit: 2.25 },
  { id: 'gemini', name: 'Gemini', vendor: 'Google', unit: 'tokens', costPerUnit: 0.000008 },
];

/** Níveis que toda IA oferece. */
export const EFFORT_LEVELS: EffortLevel[] = [
  { id: 'baixo', name: 'Baixo', multiplier: 0.5 },
  { id: 'medio', name: 'Médio', multiplier: 1 },
  { id: 'alto', name: 'Alto', multiplier: 2 },
];

export function findProvider(id: string): AiProvider | undefined {
  return AI_PROVIDERS.find((p) => p.id === id);
}

export function findLevel(id: EffortLevelId): EffortLevel {
  return EFFORT_LEVELS.find((l) => l.id === id) ?? EFFORT_LEVELS[1];
}
