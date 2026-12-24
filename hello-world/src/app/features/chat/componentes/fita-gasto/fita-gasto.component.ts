import { Component, computed, input } from '@angular/core';

import { AI_PROVIDERS } from '../../../../core/data/ai-providers';
import { DolarPipe } from '../../../../shared/pipes/dolar.pipe';
import { TrechoGasto } from '../../resumo-consumo';

/** Classes escritas por extenso para o Tailwind encontrá-las (cores definidas em styles.css). */
const COR_POR_IA: Record<string, string> = {
  gpt: 'bg-ia-gpt',
  claude: 'bg-ia-claude',
  gemini: 'bg-ia-gemini',
  devin: 'bg-ia-devin',
};

/**
 * Fita horizontal com um trecho por resposta. O tamanho do trecho é proporcional
 * ao custo e a cor indica a IA. Um trecho novo "cresce" ao entrar.
 */
@Component({
  selector: 'app-fita-gasto',
  imports: [DolarPipe],
  host: { class: 'block' },
  template: `
    <div
      class="flex h-3 w-full gap-0.5 overflow-hidden rounded-sm bg-lavanda"
      role="img"
      [attr.aria-label]="'Gasto por resposta: ' + trechos().length + ' respostas'"
    >
      @for (trecho of trechos(); track trecho.id) {
        <span
          class="min-w-1 grow-(--peso) transition-[flex-grow] duration-700 ease-out starting:grow-0"
          [class]="corDe(trecho.iaId)"
          [style.--peso]="pesoDe(trecho)"
          [title]="nomeDe(trecho.iaId) + ': ' + (trecho.custo | dolar)"
        ></span>
      }
    </div>

    <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-grafite">
      @for (ia of ias; track ia.id) {
        <li class="flex items-center gap-1.5">
          <span class="size-2.5 rounded-sm ring-1 ring-tinta/10" [class]="corDe(ia.id)"></span>
          {{ ia.name }}
        </li>
      }
    </ul>
  `,
})
export class FitaGastoComponent {
  readonly trechos = input.required<TrechoGasto[]>();

  protected readonly ias = AI_PROVIDERS;
  private readonly total = computed(() => this.trechos().reduce((soma, t) => soma + t.custo, 0));

  /**
   * Parte do total que o trecho representa (de 0 a 1).
   * Os pesos precisam somar 1: com soma menor, o flex não preenche a fita inteira.
   */
  protected pesoDe(trecho: TrechoGasto): number {
    return this.total() > 0 ? trecho.custo / this.total() : 0;
  }

  protected corDe(iaId: string): string {
    return COR_POR_IA[iaId] ?? 'bg-grafite';
  }

  protected nomeDe(iaId: string): string {
    return AI_PROVIDERS.find((p) => p.id === iaId)?.name ?? iaId;
  }
}
