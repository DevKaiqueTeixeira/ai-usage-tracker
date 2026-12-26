import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';

import { MENSAGEM_POR_CODIGO, descreverErroApi } from './erros';
import { formatarDataHora } from './formatacao';
import { LIMITE_REQUISICOES, LogsService } from './services/logs.service';
import { RegistroRequisicao } from './types';

/** Filtro por resultado: todas, só as que deram certo (2xx) ou só os erros (4xx e 5xx). */
export type FiltroStatus = 'todas' | 'sucesso' | 'erro';

/**
 * Requisições da API (aba Logs → "Requisições da API"): cada chamada que a API respondeu,
 * com o status, o código de erro e os campos recusados. Lê de GET /request-logs (tabela api_logs).
 * É aqui que aparecem os eventos inválidos (400) e o repetido (409) que o seed manda.
 * Visual: html/requisicoes-api.html  |  Estilos: css/logs.css
 */
@Component({
  selector: 'app-requisicoes-api',
  templateUrl: '../html/requisicoes-api.html',
})
export class RequisicoesApi {
  private readonly logsService = inject(LogsService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limite = LIMITE_REQUISICOES;
  protected readonly formatarDataHora = formatarDataHora;

  protected readonly estado = signal<'carregando' | 'erro' | 'pronto'>('carregando');
  protected readonly requisicoes = signal<RegistroRequisicao[]>([]);
  protected readonly mensagemErro = signal('');
  protected readonly filtro = signal<FiltroStatus>('todas');

  protected readonly visiveis = computed(() => {
    const lista = this.requisicoes();
    switch (this.filtro()) {
      case 'sucesso':
        return lista.filter((r) => r.status < 400);
      case 'erro':
        return lista.filter((r) => r.status >= 400);
      default:
        return lista;
    }
  });

  /** Quantas de cada status, para o resumo: [{ status: 201, total: 16 }, { status: 400, total: 3 }…]. */
  protected readonly porStatus = computed(() => {
    const contagem = new Map<number, number>();
    for (const r of this.requisicoes()) contagem.set(r.status, (contagem.get(r.status) ?? 0) + 1);
    return [...contagem].sort(([a], [b]) => a - b).map(([status, total]) => ({ status, total }));
  });

  protected readonly totalErros = computed(() => this.requisicoes().filter((r) => r.status >= 400).length);

  private consulta?: Subscription;

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.consulta?.unsubscribe();
    this.estado.set('carregando');
    this.consulta = this.logsService
      .listarRequisicoes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.requisicoes.set(lista);
          this.estado.set('pronto');
        },
        error: (erro: HttpErrorResponse) => {
          this.mensagemErro.set(descreverErroApi(erro));
          this.estado.set('erro');
        },
      });
  }

  /** Cor do selo pela família do status: 2xx verde-violeta, 4xx âmbar, 5xx vermelho. */
  protected classeStatus(status: number): string {
    if (status >= 500) return 'selo-erro';
    if (status >= 400) return 'selo-aviso';
    return 'selo-ok';
  }

  /** Título do erro como a tela mostra (ex.: VALIDATION_ERROR → "Dados inválidos"). */
  protected tituloDoCodigo(codigo: string): string {
    return (MENSAGEM_POR_CODIGO as Record<string, { titulo: string } | undefined>)[codigo]?.titulo ?? codigo;
  }

  protected origem(r: RegistroRequisicao): string {
    return r.origin === 'curl' ? 'curl / seed' : r.origin;
  }
}
