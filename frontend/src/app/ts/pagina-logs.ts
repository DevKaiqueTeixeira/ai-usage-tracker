import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';

import { descreverErroApi } from './services/erros-api';
import { findLevel } from './dados';
import { formatarDataHora, formatarDolar, formatarQuantidade } from './formatacao';
import { LIMITE_LOGS, LogsService } from './services/logs.service';
import { ProgramadoresService } from './services/programadores.service';
import { Programador, RegistroLog } from './tipos';

/**
 * Tela de Logs: tudo o que foi enviado no chat, com quem enviou, a IA, o que foi
 * digitado, o resultado, o consumo, o custo e a data. Lê de GET /logs.
 * Visual: html/pagina-logs.html  |  Estilos: css/logs.css
 */
@Component({
  selector: 'app-pagina-logs',
  templateUrl: '../html/pagina-logs.html',
})
export class PaginaLogs {
  private readonly logsService = inject(LogsService);
  private readonly programadoresService = inject(ProgramadoresService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limite = LIMITE_LOGS;
  protected readonly formatarDataHora = formatarDataHora;
  protected readonly formatarDolar = formatarDolar;

  /** Opções do filtro. Se a lista falhar, o filtro fica só com "Todos". */
  protected readonly programadores = signal<Programador[]>([]);
  /** developer_id escolhido no filtro; '' = todos. */
  protected readonly filtro = signal('');

  protected readonly estado = signal<'carregando' | 'erro' | 'pronto'>('carregando');
  protected readonly logs = signal<RegistroLog[]>([]);
  protected readonly mensagemErro = signal('');

  // Totais do que está na tela
  protected readonly respondidas = computed(() => this.logs().filter((l) => l.status === 'success').length);
  protected readonly custoTotal = computed(() => this.logs().reduce((soma, l) => soma + l.cost_usd, 0));

  private consulta?: Subscription;

  constructor() {
    this.programadoresService
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (lista) => this.programadores.set(lista), error: () => this.programadores.set([]) });
    this.carregar();
  }

  protected filtrar(developerId: string): void {
    this.filtro.set(developerId);
    this.carregar();
  }

  protected carregar(): void {
    this.consulta?.unsubscribe(); // uma consulta nova cancela a anterior
    this.estado.set('carregando');
    this.consulta = this.logsService
      .listar(this.filtro())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.logs.set(lista);
          this.estado.set('pronto');
        },
        error: (erro: HttpErrorResponse) => {
          this.mensagemErro.set(descreverErroApi(erro));
          this.estado.set('erro');
        },
      });
  }

  protected consumo(log: RegistroLog): string {
    return log.status === 'success' && log.unit ? formatarQuantidade(log.quantity, log.unit) : '—';
  }

  protected nivel(log: RegistroLog): string {
    return findLevel(log.level).name.toLowerCase();
  }

  /** Nome do programador escolhido no filtro, para os textos da tela. */
  protected nomeDoFiltro(): string {
    return this.programadores().find((p) => p.developer_id === this.filtro())?.name ?? this.filtro();
  }
}
