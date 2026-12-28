import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, catchError, expand, forkJoin, map, of, reduce, switchMap, throwError } from 'rxjs';

import { EventoDe } from '../analise';
import { Programador, RegistroLog, RegistroRequisicao } from '../types';
import { ConsumoService } from './consumo.service';
import { LogsService } from './logs.service';
import { ProgramadoresService } from './programadores.service';

/** Tudo o que a tela Visão de dados precisa, já junto. */
export interface DadosDaVisao {
  programadores: Programador[];
  eventos: EventoDe[];
  logs: RegistroLog[];
  requisicoes: RegistroRequisicao[];
}

/** O maior limit que a API aceita em GET /developers/{id}/events. */
const POR_PAGINA = 100;

/**
 * Junta os dados da Visão de dados usando só os endpoints que já existem:
 * a lista de programadores, os eventos de cada um (todas as páginas, seguindo o next_token),
 * os logs do chat e as requisições da API. Não existe endpoint de "todos os eventos":
 * quem não está cadastrado em /developers não entra nos gráficos.
 */
@Injectable({ providedIn: 'root' })
export class VisaoDadosService {
  private readonly consumo = inject(ConsumoService);
  private readonly logs = inject(LogsService);
  private readonly programadores = inject(ProgramadoresService);

  carregar(): Observable<DadosDaVisao> {
    return this.programadores.listar().pipe(
      switchMap((programadores) =>
        forkJoin({
          programadores: of(programadores),
          eventos: programadores.length
            ? forkJoin(programadores.map((p) => this.todosOsEventos(p.developer_id))).pipe(map((listas) => listas.flat()))
            : of([] as EventoDe[]),
          logs: this.logs.listar('', 200),
          requisicoes: this.logs.listarRequisicoes(500),
        }),
      ),
    );
  }

  /** Todas as páginas de eventos de uma pessoa. Sem eventos, a API responde 404 (NO_DATA): vira lista vazia. */
  private todosOsEventos(developerId: string): Observable<EventoDe[]> {
    return this.consumo.buscarEventos(developerId, POR_PAGINA).pipe(
      expand((pagina) => (pagina.next_token ? this.consumo.buscarEventos(developerId, POR_PAGINA, pagina.next_token) : EMPTY)),
      reduce((todos, pagina) => todos.concat(pagina.items.map((e) => ({ ...e, developer_id: developerId }))), [] as EventoDe[]),
      catchError((erro: HttpErrorResponse) => (erro.status === 404 ? of([]) : throwError(() => erro))),
    );
  }
}
