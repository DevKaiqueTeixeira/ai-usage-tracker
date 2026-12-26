import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_URL } from './consumo.service';
import { NovoRegistroLog, RegistroLog } from './tipos';

/** Quantas mensagens a tela de Logs pede (a API aceita até 200). */
export const LIMITE_LOGS = 100;

/** Logs do chat: POST /logs e GET /logs. */
@Injectable({ providedIn: 'root' })
export class LogsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/logs`;

  /** POST /logs */
  registrar(registro: NovoRegistroLog): Observable<RegistroLog> {
    return this.http.post<RegistroLog>(this.url, registro);
  }

  /** GET /logs?developer_id=&limit= (do mais recente para o mais antigo). developerId vazio = todos. */
  listar(developerId = '', limite = LIMITE_LOGS): Observable<RegistroLog[]> {
    const params: Record<string, string | number> = { limit: limite };
    if (developerId) params['developer_id'] = developerId;
    return this.http.get<{ items: RegistroLog[] }>(this.url, { params }).pipe(map((resposta) => resposta.items));
  }
}
