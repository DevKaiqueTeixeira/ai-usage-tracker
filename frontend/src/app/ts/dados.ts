import { AiProvider, EffortLevel, EffortLevelId, Tool, UsageUnit } from './types';

/**
 * As IAs disponíveis no chat. Preços são inventados.
 * Cada uma é gravada na API como uma das 3 ferramentas aceitas pelo case:
 *   GPT    → copilot (o Copilot usa modelos GPT), em requisições
 *   Claude → bedrock (modelos servidos pela AWS), em tokens
 *   Devin  → devin, em ACUs
 *   Gemini → bedrock, em tokens
 */
export const AI_PROVIDERS: AiProvider[] = [
  { id: 'gpt', name: 'GPT', vendor: 'OpenAI', unit: 'requisições', costPerUnit: 0.04, tool: 'copilot' },
  { id: 'claude', name: 'Claude', vendor: 'Anthropic', unit: 'tokens', costPerUnit: 0.000015, tool: 'bedrock' },
  { id: 'devin', name: 'Devin', vendor: 'Cognition', unit: 'ACUs', costPerUnit: 2.25, tool: 'devin' },
  { id: 'gemini', name: 'Gemini', vendor: 'Google', unit: 'tokens', costPerUnit: 0.000008, tool: 'bedrock' },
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

/** Nome e unidade de cada ferramenta do case (devin = ACUs, copilot = requisições, bedrock = tokens). */
export const FERRAMENTAS: Record<Tool, { nome: string; unidade: UsageUnit }> = {
  devin: { nome: 'Devin', unidade: 'ACUs' },
  copilot: { nome: 'Copilot', unidade: 'requisições' },
  bedrock: { nome: 'Bedrock', unidade: 'tokens' },
};
