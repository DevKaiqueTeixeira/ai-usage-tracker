import { Injectable } from '@angular/core';
import { Observable, mergeMap, of, throwError, timer } from 'rxjs';

import { AI_PROVIDERS } from '../data/ai-providers';
import { ChatReply, ChatRequest } from '../models/chat-message.model';

/** Chance de um envio simulado dar certo (70%). */
export const SUCCESS_RATE = 0.7;
const MIN_DELAY_MS = 600;
const MAX_EXTRA_DELAY_MS = 900;

/**
 * Simula o envio de um prompt para uma IA.
 * Ainda não chama o backend: espera um tempo aleatório e
 * devolve sucesso ou erro também de forma aleatória.
 */
@Injectable({ providedIn: 'root' })
export class ChatService {
  send(request: ChatRequest): Observable<ChatReply> {
    const delay = MIN_DELAY_MS + Math.random() * MAX_EXTRA_DELAY_MS;
    const succeeded = Math.random() < SUCCESS_RATE;

    return timer(delay).pipe(
      mergeMap(() =>
        succeeded
          ? of(this.buildReply(request))
          : throwError(() => new Error('Falha simulada ao enviar o prompt. Tente novamente.')),
      ),
    );
  }

  private buildReply({ prompt, providerId, modelId }: ChatRequest): ChatReply {
    const provider = AI_PROVIDERS.find((p) => p.id === providerId);
    const model = provider?.models.find((m) => m.id === modelId);
    const modelName = model?.name ?? modelId;

    return {
      content: `Resposta simulada do ${modelName}: recebi seu prompt com ${prompt.length} caracteres.`,
    };
  }
}
