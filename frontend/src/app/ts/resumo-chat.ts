// Gasto da conversa do chat. Função pura, sem depender do Angular.

import { ChatMessage } from './types';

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
