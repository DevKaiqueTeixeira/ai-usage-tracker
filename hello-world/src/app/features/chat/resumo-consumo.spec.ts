import { ChatMessage } from '../../core/models/chat-message.model';
import { resumirConsumo } from './resumo-consumo';

function mensagem(parcial: Partial<ChatMessage>): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role: 'assistant',
    content: '',
    providerId: 'claude',
    providerName: 'Claude',
    level: 'medio',
    status: 'success',
    createdAt: new Date(),
    ...parcial,
  };
}

describe('resumirConsumo', () => {
  it('soma o custo das respostas com sucesso', () => {
    const resumo = resumirConsumo([
      mensagem({ usage: { quantity: 1, unit: 'tokens', costUsd: 0.1 } }),
      mensagem({ providerId: 'gpt', usage: { quantity: 1, unit: 'tokens', costUsd: 0.2 } }),
    ]);

    expect(resumo.custoTotal).toBe(0.3);
    expect(resumo.eventos).toBe(2);
    expect(resumo.trechos.map((t) => [t.iaId, t.custo])).toEqual([
      ['claude', 0.1],
      ['gpt', 0.2],
    ]);
  });

  it('ignora mensagens do usuário e respostas com erro', () => {
    const resumo = resumirConsumo([
      mensagem({ role: 'user', usage: { quantity: 1, unit: 'ACUs', costUsd: 5 } }),
      mensagem({ status: 'error', usage: { quantity: 1, unit: 'ACUs', costUsd: 5 } }),
      mensagem({ usage: { quantity: 2, unit: 'ACUs', costUsd: 4.5 } }),
    ]);

    expect(resumo.custoTotal).toBe(4.5);
    expect(resumo.eventos).toBe(1);
  });

  it('começa zerado numa conversa vazia', () => {
    expect(resumirConsumo([])).toEqual({ custoTotal: 0, eventos: 0, trechos: [] });
  });
});
