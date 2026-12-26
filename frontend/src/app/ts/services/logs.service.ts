import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { listarLogs, listarRequisicoes, registrarLog } from '../endpoints/logs';
import { NovoRegistroLog, RegistroLog, RegistroRequisicao } from '../types';

/** Quantas mensagens a tela de Logs pede (a API aceita até 200). */
export const LIMITE_LOGS = 100;

/** Quantas requisições da API a tela pede (a API aceita até 500). */
export const LIMITE_REQUISICOES = 200;

/** Logs do chat e requisições da API. As URLs ficam em endpoints/logs.ts. */
@Injectable({ providedIn: 'root' })
export class LogsService {
  private readonly http = inject(HttpClient);

  registrar(registro: NovoRegistroLog): Observable<RegistroLog> {
    return this.http.post<RegistroLog>(registrarLog(), registro);
  }

  /** developerId vazio = de todo mundo. */
  listar(developerId = '', limite = LIMITE_LOGS): Observable<RegistroLog[]> {
    const params: Record<string, string | number> = { limit: limite };
    if (developerId) params['developer_id'] = developerId;
    return this.http.get<{ items: RegistroLog[] }>(listarLogs(), { params }).pipe(map((resposta) => resposta.items));
  }

  /** Requisições que a API respondeu (status, código de erro, duração, quem chamou). */
  listarRequisicoes(limite = LIMITE_REQUISICOES): Observable<RegistroRequisicao[]> {
    return this.http
      .get<{ items: RegistroRequisicao[] }>(listarRequisicoes(), { params: { limit: limite } })
      .pipe(map((resposta) => resposta.items));
  }
}
