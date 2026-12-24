import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { EventsResponse, Summary } from './tipos';

/**
 * Endereço da API em Go. O navegador chama direto a porta 8080, e a API libera
 * o Angular (:4200) por CORS. Vale com `ng serve` e com `docker compose up`.
 */
export const API_URL = 'http://localhost:8080';

/** Quantos eventos recentes a tela pede (o padrão da API do case). */
export const LIMITE_EVENTOS = 20;

/** Busca o consumo de uma pessoa desenvolvedora na API. */
@Injectable({ providedIn: 'root' })
export class ConsumoService {
  private readonly http = inject(HttpClient);

  /** GET /developers/{id}/summary?month=YYYY-MM */
  buscarResumo(developerId: string, mes: string): Observable<Summary> {
    return this.http.get<Summary>(`${API_URL}/developers/${encodeURIComponent(developerId)}/summary`, {
      params: { month: mes },
    });
  }

  /** GET /developers/{id}/events?limit=N (mais recente primeiro) */
  buscarEventos(developerId: string, limite = LIMITE_EVENTOS): Observable<EventsResponse> {
    return this.http.get<EventsResponse>(`${API_URL}/developers/${encodeURIComponent(developerId)}/events`, {
      params: { limit: limite },
    });
  }
}
