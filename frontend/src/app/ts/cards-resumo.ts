import { Component, input } from '@angular/core';

import { formatarDataHora, formatarDolar } from './formatacao';
import { Summary } from './tipos';

/** Cards de resumo do mês: custo total, total de eventos e última atividade. */
@Component({
  selector: 'app-cards-resumo',
  templateUrl: '../html/cards-resumo.html',
})
export class CardsResumo {
  readonly resumo = input.required<Summary>();

  protected readonly formatarDolar = formatarDolar;
  protected readonly formatarDataHora = formatarDataHora;
}
