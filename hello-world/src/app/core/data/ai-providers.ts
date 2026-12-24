import { AiProvider } from '../models/ai-provider.model';

/**
 * Lista simulada de ferramentas e modelos.
 * Para adicionar ou trocar um modelo, basta editar este arquivo.
 */
export const AI_PROVIDERS: AiProvider[] = [
  {
    id: 'copilot',
    name: 'GitHub Copilot',
    description: 'Assistente de código no editor',
    models: [
      { id: 'copilot-gpt-5', name: 'GPT-5' },
      { id: 'copilot-sonnet-5-5', name: 'Claude Sonnet 5.5' },
    ],
  },
  {
    id: 'devin',
    name: 'Devin',
    description: 'Agente autônomo de engenharia',
    models: [{ id: 'devin-default', name: 'Devin' }],
  },
  {
    id: 'claude',
    name: 'Claude',
    description: 'Modelos da Anthropic',
    models: [
      { id: 'claude-opus-5-5', name: 'Opus 5.5' },
      { id: 'claude-sonnet-5-5', name: 'Sonnet 5.5' },
      { id: 'claude-haiku-5-5', name: 'Haiku 5.5' },
    ],
  },
  {
    id: 'gpt',
    name: 'GPT',
    description: 'Modelos da OpenAI',
    models: [
      { id: 'gpt-5', name: 'GPT-5' },
      { id: 'gpt-5-mini', name: 'GPT-5 mini' },
    ],
  },
];
