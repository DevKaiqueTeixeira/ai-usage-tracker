import { formatarDolar, formatarQuantidade, resumirConsumo } from './consumo';
import { ChatMessage } from './tipos';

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

// Intl usa espaço não separável entre "US$" e o número; normalizamos para comparar.
const semEspacoEspecial = (texto: string) => texto.replace(/\u00a0/g, ' ');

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

describe('formatarDolar', () => {
  it('usa vírgula decimal e duas casas', () => {
    expect(semEspacoEspecial(formatarDolar(28.13))).toBe('US$ 28,13');
    expect(semEspacoEspecial(formatarDolar(1234.5))).toBe('US$ 1.234,50');
  });

  it('mostra até quatro casas para valores menores que um centavo', () => {
    expect(semEspacoEspecial(formatarDolar(0.0083))).toBe('US$ 0,0083');
  });

  it('mostra zero com duas casas', () => {
    expect(semEspacoEspecial(formatarDolar(0))).toBe('US$ 0,00');
  });
});

describe('formatarQuantidade', () => {
  it('separa milhar e usa a unidade no plural', () => {
    expect(formatarQuantidade(1240, 'tokens')).toBe('1.240 tokens');
    expect(formatarQuantidade(1.4, 'ACUs')).toBe('1,4 ACUs');
  });

  it('usa a unidade no singular quando a quantidade é 1', () => {
    expect(formatarQuantidade(1, 'requisições')).toBe('1 requisição');
  });
});
