// Cálculos e formatação do consumo. Funções puras: recebem dados e devolvem resultado,
// sem depender do Angular, o que deixa tudo fácil de testar.

import { ChatMessage, UsageUnit } from './tipos';

/** Uma resposta que gerou gasto, na ordem em que aconteceu. */
export interface TrechoGasto {
  id: string;
  iaId: string;
  custo: number;
}

export interface ResumoConsumo {
  /** Soma do custo de todas as respostas com sucesso. */
  custoTotal: number;
  /** Quantas respostas geraram consumo. */
  eventos: number;
  /** Cada resposta com gasto, usada para desenhar a fita. */
  trechos: TrechoGasto[];
}

/** Calcula o gasto da conversa. Respostas com erro não contam. */
export function resumirConsumo(mensagens: ChatMessage[]): ResumoConsumo {
  const trechos: TrechoGasto[] = [];
  let custoTotal = 0;

  for (const mensagem of mensagens) {
    if (mensagem.role !== 'assistant' || mensagem.status !== 'success' || !mensagem.usage) continue;
    custoTotal += mensagem.usage.costUsd;
    trechos.push({ id: mensagem.id, iaId: mensagem.providerId, custo: mensagem.usage.costUsd });
  }

  // Evita sobras de ponto flutuante (ex.: 0.1 + 0.2 = 0.30000000000000004).
  return { custoTotal: Math.round(custoTotal * 10_000) / 10_000, eventos: trechos.length, trechos };
}

const DOLAR_2_CASAS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' });
const DOLAR_4_CASAS = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

/**
 * Formata dólares no padrão brasileiro: 28.13 → "US$ 28,13".
 * Valores abaixo de 1 centavo ganham até 4 casas para não virarem "US$ 0,00".
 */
export function formatarDolar(valor: number): string {
  const formato = valor > 0 && valor < 0.01 ? DOLAR_4_CASAS : DOLAR_2_CASAS;
  return formato.format(valor);
}

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const SINGULAR: Record<UsageUnit, string> = {
  ACUs: 'ACU',
  'requisições': 'requisição',
  tokens: 'token',
};

/** Formata consumo com a unidade: 1240 → "1.240 tokens", 1 → "1 requisição". */
export function formatarQuantidade(valor: number, unidade: UsageUnit): string {
  const nome = valor === 1 ? SINGULAR[unidade] : unidade;
  return `${NUMERO.format(valor)} ${nome}`;
}
