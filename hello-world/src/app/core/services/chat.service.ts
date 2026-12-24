import { Injectable } from '@angular/core';
import { Observable, mergeMap, of, throwError, timer } from 'rxjs';

import { findLevel, findProvider } from '../data/ai-providers';
import { UsageUnit } from '../models/ai-provider.model';
import { ChatReply, ChatRequest, Usage } from '../models/chat-message.model';

/** Chance de um envio simulado dar certo (70%). */
export const SUCCESS_RATE = 0.7;
const MIN_DELAY_MS = 600;
const MAX_EXTRA_DELAY_MS = 900;

/**
 * Simula o envio de um prompt para uma IA.
 * Ainda não chama o backend: espera um tempo aleatório, devolve sucesso
 * ou erro também de forma aleatória e inventa quanto a resposta consumiu.
 * O nível escolhido multiplica o consumo (baixo x0,5, médio x1, alto x2).
 */
@Injectable({ providedIn: 'root' })
export class ChatService {
  send(request: ChatRequest): Observable<ChatReply> {
    const provider = findProvider(request.providerId);
    if (!provider) {
      return throwError(() => new Error(`IA desconhecida: ${request.providerId}`));
    }

    const level = findLevel(request.level);
    const delay = MIN_DELAY_MS + Math.random() * MAX_EXTRA_DELAY_MS;
    const succeeded = Math.random() < SUCCESS_RATE;

    return timer(delay).pipe(
      mergeMap(() => {
        if (!succeeded) {
          return throwError(
            () => new Error(`${provider.name} não respondeu (falha simulada). Reenvie o prompt para tentar de novo.`),
          );
        }
        const quantity = simulateQuantity(provider.unit, request.prompt, level.multiplier);
        const usage: Usage = {
          quantity,
          unit: provider.unit,
          costUsd: round(quantity * provider.costPerUnit, 4),
        };
        return of({
          content: `Resposta simulada do ${provider.name} no nível ${level.name.toLowerCase()}. Recebi seu prompt de ${request.prompt.length} caracteres.`,
          usage,
        });
      }),
    );
  }
}

/** Inventa um consumo plausível para cada unidade, ajustado pelo nível. */
function simulateQuantity(unit: UsageUnit, prompt: string, multiplier: number): number {
  switch (unit) {
    case 'tokens':
      return Math.round((prompt.length * 4 + 200 + Math.random() * 1200) * multiplier);
    case 'requisições':
      return 1;
    case 'ACUs':
      return round((0.3 + Math.random() * 2.2) * multiplier, 1);
  }
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
