import { Component, input, model } from '@angular/core';

import { Opcao } from '../opcao.model';

const BASE =
  'rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors ' +
  'focus-visible:outline-2 focus-visible:outline-violeta disabled:cursor-not-allowed';
const SELECIONADA = 'bg-papel text-violeta shadow-sm';
const NAO_SELECIONADA = 'text-grafite hover:text-tinta';

/** Controle segmentado: uma faixa de opções onde só uma fica selecionada. */
@Component({
  selector: 'app-grupo-opcoes',
  template: `
    <div class="inline-flex gap-0.5 rounded-lg bg-lavanda p-0.5" role="radiogroup" [attr.aria-label]="rotulo()">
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
