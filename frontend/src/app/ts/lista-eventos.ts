import { Component, input, output } from '@angular/core';

import { FERRAMENTAS } from './dados';
import { formatarDataHora, formatarDolar, formatarQuantidade } from './formatacao';
import { UsageEvent } from './types';

/**
 * Lista dos eventos mais recentes, do mais novo para o mais antigo (a API já manda nessa ordem).
 * O botão "Carregar mais" só avisa a página (carregarMais); quem busca a próxima página é ela.
 */
@Component({
  selector: 'app-lista-eventos',
  templateUrl: '../html/lista-eventos.html',
})
export class ListaEventos {
  readonly eventos = input.required<UsageEvent[]>();
  /** Há mais eventos na API (veio um next_token). */
  readonly temMais = input(false);
  readonly carregandoMais = input(false);
  readonly erroMais = input('');
  readonly carregarMais = output<void>();

  protected readonly formatarDolar = formatarDolar;
  protected readonly formatarDataHora = formatarDataHora;

  protected nome(evento: UsageEvent): string {
    return FERRAMENTAS[evento.tool]?.nome ?? evento.tool;
  }

  protected consumo(evento: UsageEvent): string {
    const unidade = FERRAMENTAS[evento.tool]?.unidade;
    return unidade ? formatarQuantidade(evento.quantity, unidade) : String(evento.quantity);
  }
}
