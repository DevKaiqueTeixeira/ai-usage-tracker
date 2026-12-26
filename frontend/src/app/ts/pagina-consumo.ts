import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subscription, forkJoin } from 'rxjs';

import { CardsResumo } from './cards-resumo';
import { ConsumoService, LIMITE_EVENTOS } from './services/consumo.service';
import { descreverErroApi } from './services/erros-api';
import { ProgramadoresService } from './services/programadores.service';
import { formatarMes, mesAtual } from './formatacao';
import { ListaEventos } from './lista-eventos';
import { TabelaFerramentas } from './tabela-ferramentas';
import { Programador, Summary, UsageEvent } from './types';

/** Os estados que o case pede que a tela trate. */
export type EstadoTela = 'carregando' | 'erro' | 'vazio' | 'pronto';

/**
 * Tela principal (pedida no case): consumo de uma pessoa desenvolvedora no mês.
 * Visual: html/pagina-consumo.html | Estilos: css/consumo.css
 */
@Component({
  selector: 'app-pagina-consumo',
  imports: [CardsResumo, TabelaFerramentas, ListaEventos],
  templateUrl: '../html/pagina-consumo.html',
})
export class PaginaConsumo {
  private readonly consumoService = inject(ConsumoService);
  private readonly programadoresService = inject(ProgramadoresService);
  private busca?: Subscription;

  // ---------- Filtros (o que está digitado) ----------
  protected readonly developerId = signal('dev-123');
  protected readonly mes = signal(mesAtual());
  protected readonly mesMaximo = mesAtual();

  // ---------- Programadores cadastrados (GET /developers), para o select ----------
  protected readonly programadores = signal<Programador[]>([]);
  /** Sem lista (API fora ou ninguém cadastrado), a tela volta a ter um campo de texto. */
  protected readonly listaCarregada = signal(false);

  // ---------- Resultado da última consulta ----------
  protected readonly estado = signal<EstadoTela>('carregando');
  protected readonly resumo = signal<Summary | null>(null);
  protected readonly eventos = signal<UsageEvent[]>([]);
  /** next_token da última página: vazio = não há mais eventos. */
  protected readonly proximo = signal('');
  protected readonly carregandoMais = signal(false);
  protected readonly erroMais = signal('');
  private buscaMais?: Subscription;
  protected readonly mensagemErro = signal('');
  /** O que foi consultado, para os textos não mudarem enquanto a pessoa digita. */
  protected readonly consultado = signal({ developerId: '', mes: '' });

  protected readonly podeConsultar = computed(
    () => this.estado() !== 'carregando' && this.developerId().trim().length > 0 && this.mes().length > 0,
  );

  protected readonly formatarMes = formatarMes;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.busca?.unsubscribe();
      this.buscaMais?.unsubscribe();
    });
    this.consultar();
    this.carregarProgramadores();
  }

  /** Preenche o select. Se o ID atual não está cadastrado, passa para o primeiro da lista. */
  private carregarProgramadores(): void {
    this.programadoresService.listar().subscribe({
      next: (lista) => {
        this.programadores.set(lista);
        this.listaCarregada.set(lista.length > 0);
        if (lista.length > 0 && !lista.some((p) => p.developer_id === this.developerId())) {
          this.developerId.set(lista[0].developer_id);
          this.consultar();
        }
      },
      error: () => this.listaCarregada.set(false),
    });
  }

  /** Busca resumo e eventos ao mesmo tempo. Chamado ao abrir a tela, no botão Consultar e no Tentar novamente. */
  protected consultar(evento?: Event): void {
    evento?.preventDefault();
    const developerId = this.developerId().trim();
    const mes = this.mes();
    if (!developerId || !mes) return;

    this.busca?.unsubscribe();
    this.buscaMais?.unsubscribe();
    this.carregandoMais.set(false);
    this.erroMais.set('');
    this.consultado.set({ developerId, mes });
    this.estado.set('carregando');

    this.busca = forkJoin({
      resumo: this.consumoService.buscarResumo(developerId, mes),
      eventos: this.consumoService.buscarEventos(developerId),
    }).subscribe({
      next: ({ resumo, eventos }) => {
        this.resumo.set(resumo);
        this.eventos.set(eventos.items);
        this.proximo.set(eventos.next_token ?? '');
        this.estado.set(resumo.total_events === 0 ? 'vazio' : 'pronto');
      },
      error: (erro: HttpErrorResponse) => {
        this.resumo.set(null);
        this.eventos.set([]);
        this.proximo.set('');
        // 404 = developer sem dados: não é falha, é o estado vazio.
        if (erro.status === 404) {
          this.estado.set('vazio');
          return;
        }
        this.mensagemErro.set(descreverErroApi(erro));
        this.estado.set('erro');
      },
    });
  }

  /** Botão "Carregar mais": busca a próxima página e junta no fim da lista. */
  protected carregarMais(): void {
    const proximo = this.proximo();
    if (!proximo || this.carregandoMais()) return;

    this.carregandoMais.set(true);
    this.erroMais.set('');
    this.buscaMais = this.consumoService
      .buscarEventos(this.consultado().developerId, LIMITE_EVENTOS, proximo)
      .subscribe({
        next: (pagina) => {
          this.eventos.update((atuais) => [...atuais, ...pagina.items]);
          this.proximo.set(pagina.next_token ?? '');
          this.carregandoMais.set(false);
        },
        error: (erro: HttpErrorResponse) => {
          this.erroMais.set(descreverErroApi(erro));
          this.carregandoMais.set(false);
        },
      });
  }
}
