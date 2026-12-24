import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { EventsResponse, Summary, UsageEvent } from './tipos';

/**
 * Endereço da API em Go. O navegador chama direto a porta 8080, e a API libera
 * o Angular (:4200) por CORS. Vale com `ng serve` e com `docker compose up`.
 */
export const API_URL = 'http://localhost:8080';

/** Quantos eventos recentes a tela pede (o padrão da API do case). */
export const LIMITE_EVENTOS = 20;

/** Conversa com a API de consumo: grava eventos e busca o consumo de uma pessoa. */
@Injectable({ providedIn: 'root' })
export class ConsumoService {
  private readonly http = inject(HttpClient);

  /** POST /events */
  registrarEvento(evento: UsageEvent): Observable<UsageEvent> {
    return this.http.post<UsageEvent>(`${API_URL}/events`, evento);
  }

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

/** Transforma um erro HTTP da API numa frase para a tela. */
export function descreverErroApi(erro: HttpErrorResponse): string {
  if (erro.status === 0) return 'Não foi possível falar com a API. Confira se ela está rodando.';

  const erros: { field: string; message: string }[] | undefined = erro.error?.errors;
  if (erro.status === 400 && erros?.length) {
    return 'Dados recusados: ' + erros.map((e) => `${e.field} ${e.message}`).join('; ') + '.';
  }
  return `A API respondeu com erro ${erro.status}. Tente de novo em instantes.`;
}
