import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { eventosRecentes, registrarEvento, resumoDoMes } from '../endpoints/eventos';
import { EventsResponse, Summary, UsageEvent } from '../types';

/**
 * Quantos eventos a tela pede por página. A API usa 20 quando não recebe limit (o padrão do case);
 * a tela pede 5 para a lista ficar curta e o "Carregar mais" (next_token) aparecer.
 */
export const LIMITE_EVENTOS = 5;

/** Conversa com a API de consumo: grava eventos e busca o consumo de uma pessoa. */
@Injectable({ providedIn: 'root' })
export class ConsumoService {
  private readonly http = inject(HttpClient);

  registrarEvento(evento: UsageEvent): Observable<UsageEvent> {
    return this.http.post<UsageEvent>(registrarEvento(), evento);
  }

  buscarResumo(developerId: string, mes: string): Observable<Summary> {
    return this.http.get<Summary>(resumoDoMes(developerId), { params: { month: mes } });
  }

  /** Uma página de eventos. Para a próxima, passe o next_token da página anterior. */
  buscarEventos(developerId: string, limite = LIMITE_EVENTOS, proximo = ''): Observable<EventsResponse> {
    const params: Record<string, string | number> = { limit: limite };
    if (proximo) params['next_token'] = proximo;
    return this.http.get<EventsResponse>(eventosRecentes(developerId), { params });
  }
}
