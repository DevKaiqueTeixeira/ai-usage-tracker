import { Component, input, model } from '@angular/core';

import { Opcao } from '../opcao.model';

const BASE =
  'flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ' +
  'focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50';
const SELECIONADA = 'bg-white text-violet-700 shadow-sm ring-1 ring-neutral-200';
const NAO_SELECIONADA = 'text-neutral-500 hover:text-neutral-900';

/** Controle segmentado: uma faixa de opções onde só uma fica selecionada. */
@Component({
  selector: 'app-grupo-opcoes',
  template: `
    <div
      class="flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1"
      role="radiogroup"
      [attr.aria-label]="rotulo()"
    >
      @for (opcao of opcoes(); track opcao.valor) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="estaSelecionada(opcao)"
          [disabled]="desabilitado()"
          [class]="classesDe(opcao)"
          (click)="valor.set(opcao.valor)"
        >
          {{ opcao.rotulo }}
        </button>
      }
    </div>
  `,
})
export class GrupoOpcoesComponent {
  readonly opcoes = input.required<Opcao[]>();
  readonly valor = model('');
  readonly rotulo = input('');
  readonly desabilitado = input(false);

  protected estaSelecionada(opcao: Opcao): boolean {
    return opcao.valor === this.valor();
  }

  protected classesDe(opcao: Opcao): string {
    return `${BASE} ${this.estaSelecionada(opcao) ? SELECIONADA : NAO_SELECIONADA}`;
  }
}
