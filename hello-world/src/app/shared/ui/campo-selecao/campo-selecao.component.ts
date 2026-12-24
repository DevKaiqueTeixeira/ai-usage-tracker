import { Component, input, model } from '@angular/core';

import { IconeComponent } from '../icone/icone.component';
import { Opcao } from '../opcao.model';

/** Select nativo com visual do sistema (seta própria, foco roxo). */
@Component({
  selector: 'app-campo-selecao',
  imports: [IconeComponent],
  template: `
    <label class="relative block">
      <span class="sr-only">{{ rotulo() }}</span>
      <select
        class="h-10 w-full cursor-pointer appearance-none rounded-xl border border-neutral-200 bg-white
               pl-3 pr-9 text-sm font-medium text-neutral-800 transition
               hover:border-violet-300 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-100
               disabled:cursor-not-allowed disabled:opacity-50"
        [disabled]="desabilitado()"
        (change)="aoMudar($event)"
      >
        @for (opcao of opcoes(); track opcao.valor) {
          <option [value]="opcao.valor" [selected]="opcao.valor === valor()">{{ opcao.rotulo }}</option>
        }
      </select>
      <app-icone
        nome="seta"
        [tamanho]="16"
        class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
      />
    </label>
  `,
})
export class CampoSelecaoComponent {
  readonly opcoes = input.required<Opcao[]>();
  readonly valor = model('');
  readonly rotulo = input('');
  readonly desabilitado = input(false);

  protected aoMudar(evento: Event): void {
    this.valor.set((evento.target as HTMLSelectElement).value);
  }
}
