import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_URL } from './consumo.service';
import { Programador } from './tipos';

/** CRUD de programadores: GET, POST, PUT e DELETE em /developers. */
@Injectable({ providedIn: 'root' })
export class ProgramadoresService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/developers`;

  /** GET /developers (em ordem alfabética de nome) */
  listar(): Observable<Programador[]> {
    return this.http.get<{ items: Programador[] }>(this.url).pipe(map((resposta) => resposta.items));
  }

  /** POST /developers */
  cadastrar(programador: Programador): Observable<Programador> {
    return this.http.post<Programador>(this.url, programador);
  }

  /** PUT /developers/{id}: só o nome muda */
  editar(developerId: string, nome: string): Observable<Programador> {
    return this.http.put<Programador>(`${this.url}/${encodeURIComponent(developerId)}`, { name: nome });
  }

  /** DELETE /developers/{id} */
  excluir(developerId: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${encodeURIComponent(developerId)}`);
  }
}
