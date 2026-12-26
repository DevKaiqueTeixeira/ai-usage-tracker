import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { eventosRecentes, registrarEvento, resumoDoMes } from '../endpoints/eventos';
import { EventsResponse, Summary, UsageEvent } from '../tipos';

/** Quantos eventos recentes a tela pede (o padrão da API do case). */
export const LIMITE_EVENTOS = 20;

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

  buscarEventos(developerId: string, limite = LIMITE_EVENTOS): Observable<EventsResponse> {
    return this.http.get<EventsResponse>(eventosRecentes(developerId), { params: { limit: limite } });
  }
}
