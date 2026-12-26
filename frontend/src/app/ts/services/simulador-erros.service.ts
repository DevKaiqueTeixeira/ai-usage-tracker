import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, concat, last, map, of } from 'rxjs';

import { CenarioErro, ErroTela, traduzirErro } from '../erros';

/** Resultado de um cenário: o que a API respondeu e como a tela traduziu. */
export interface ResultadoSimulacao {
  status: number;
  /** Corpo da resposta, como chegou (para mostrar o JSON cru). */
  resposta: unknown;
  /** Tradução para a tela; null se a API aceitou (não deu erro). */
  erro: ErroTela | null;
  /** O status e o código bateram com o esperado no cenário. */
  conforme: boolean;
}

/** Dispara os cenários da tela Simular erros. */
@Injectable({ providedIn: 'root' })
export class SimuladorErrosService {
  private readonly http = inject(HttpClient);

  simular(cenario: CenarioErro): Observable<ResultadoSimulacao> {
    const enviar = this.enviar(cenario);
    // Nos cenários de conflito, manda uma vez antes e fica só com a segunda resposta.
    return (cenario.repetir ? concat(this.enviar(cenario), enviar) : enviar).pipe(last());
  }

  private enviar(cenario: CenarioErro): Observable<ResultadoSimulacao> {
    return this.http
      .request(cenario.metodo, cenario.url, {
        body: cenario.corpo,
        observe: 'response',
        responseType: 'json',
      })
      .pipe(
        map((resp) => ({ status: resp.status, resposta: resp.body, erro: null, conforme: false })),
        catchError((erro: HttpErrorResponse) => {
          const tela = traduzirErro(erro);
          return of({
            status: erro.status,
            resposta: erro.error,
            erro: tela,
            conforme: tela.status === cenario.statusEsperado && tela.codigo === cenario.codigoEsperado,
          });
        }),
      );
  }
}
