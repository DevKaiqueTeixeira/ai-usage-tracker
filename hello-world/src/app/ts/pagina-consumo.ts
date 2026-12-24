import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subscription, forkJoin } from 'rxjs';

import { CardsResumo } from './cards-resumo';
import { ConsumoService } from './consumo.service';
import { formatarMes, mesAtual } from './formatacao';
import { ListaEventos } from './lista-eventos';
import { TabelaFerramentas } from './tabela-ferramentas';
import { Summary, UsageEvent } from './tipos';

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
  private busca?: Subscription;

  // ---------- Filtros (o que está digitado) ----------
  protected readonly developerId = signal('dev-123');
  protected readonly mes = signal(mesAtual());
  protected readonly mesMaximo = mesAtual();

  // ---------- Resultado da última consulta ----------
  protected readonly estado = signal<EstadoTela>('carregando');
  protected readonly resumo = signal<Summary | null>(null);
  protected readonly eventos = signal<UsageEvent[]>([]);
  protected readonly mensagemErro = signal('');
  /** O que foi consultado, para os textos não mudarem enquanto a pessoa digita. */
  protected readonly consultado = signal({ developerId: '', mes: '' });

  protected readonly podeConsultar = computed(
    () => this.estado() !== 'carregando' && this.developerId().trim().length > 0 && this.mes().length > 0,
  );

  protected readonly formatarMes = formatarMes;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.busca?.unsubscribe());
    this.consultar();
  }

  /** Busca resumo e eventos ao mesmo tempo. Chamado ao abrir a tela, no botão Consultar e no Tentar novamente. */
  protected consultar(evento?: Event): void {
    evento?.preventDefault();
    const developerId = this.developerId().trim();
    const mes = this.mes();
    if (!developerId || !mes) return;

    this.busca?.unsubscribe();
    this.consultado.set({ developerId, mes });
    this.estado.set('carregando');

    this.busca = forkJoin({
      resumo: this.consumoService.buscarResumo(developerId, mes),
      eventos: this.consumoService.buscarEventos(developerId),
    }).subscribe({
      next: ({ resumo, eventos }) => {
        this.resumo.set(resumo);
        this.eventos.set(eventos.items);
        this.estado.set(resumo.total_events === 0 ? 'vazio' : 'pronto');
      },
      error: (erro: HttpErrorResponse) => {
        this.resumo.set(null);
        this.eventos.set([]);
        // 404 = developer sem dados: não é falha, é o estado vazio.
        if (erro.status === 404) {
          this.estado.set('vazio');
          return;
        }
        this.mensagemErro.set(descreverErro(erro));
        this.estado.set('erro');
      },
    });
  }
}

/** Transforma o erro HTTP numa frase para a tela. */
export function descreverErro(erro: HttpErrorResponse): string {
  if (erro.status === 0) return 'Não foi possível falar com a API. Confira se ela está rodando.';
  const primeiro = erro.error?.errors?.[0];
  if (erro.status === 400 && primeiro) return `Parâmetro inválido: ${primeiro.field} ${primeiro.message}.`;
  return `A API respondeu com erro ${erro.status}. Tente de novo em instantes.`;
}
