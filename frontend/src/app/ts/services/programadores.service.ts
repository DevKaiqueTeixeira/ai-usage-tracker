import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import {
  cadastrarProgramador,
  editarProgramador,
  excluirProgramador,
  listarProgramadores,
} from '../endpoints/programadores';
import { Programador } from '../tipos';

/** CRUD de programadores. As URLs ficam em endpoints/programadores.ts. */
@Injectable({ providedIn: 'root' })
export class ProgramadoresService {
  private readonly http = inject(HttpClient);

  listar(): Observable<Programador[]> {
    return this.http.get<{ items: Programador[] }>(listarProgramadores()).pipe(map((resposta) => resposta.items));
  }

  cadastrar(programador: Programador): Observable<Programador> {
    return this.http.post<Programador>(cadastrarProgramador(), programador);
  }

  /** Só o nome muda: o ID está gravado nos eventos e logs. */
  editar(developerId: string, nome: string): Observable<Programador> {
    return this.http.put<Programador>(editarProgramador(developerId), { name: nome });
  }

  excluir(developerId: string): Observable<void> {
    return this.http.delete<void>(excluirProgramador(developerId));
  }
}
