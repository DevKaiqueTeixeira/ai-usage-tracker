import { Component, input } from '@angular/core';

import { FERRAMENTAS } from './dados';
import { formatarDataHora, formatarDolar, formatarQuantidade } from './formatacao';
import { UsageEvent } from './tipos';

/** Lista dos eventos mais recentes, do mais novo para o mais antigo (a API já manda nessa ordem). */
@Component({
  selector: 'app-lista-eventos',
  templateUrl: '../html/lista-eventos.html',
})
export class ListaEventos {
  readonly eventos = input.required<UsageEvent[]>();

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
