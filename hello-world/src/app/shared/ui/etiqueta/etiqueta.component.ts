import { Component, computed, input } from '@angular/core';

export type TomEtiqueta = 'neutro' | 'marca' | 'sucesso' | 'erro';

const TONS: Record<TomEtiqueta, string> = {
  neutro: 'bg-neutral-100 text-neutral-600 ring-neutral-200',
  marca: 'bg-violet-50 text-violet-700 ring-violet-200',
  sucesso: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  erro: 'bg-red-50 text-red-700 ring-red-200',
};

/** Pequena etiqueta de status (ex.: "Sucesso", "Erro"). */
@Component({
  selector: 'app-etiqueta',
  template: `<span [class]="classes()"><ng-content /></span>`,
})
export class EtiquetaComponent {
  readonly tom = input<TomEtiqueta>('neutro');

  protected readonly classes = computed(
    () =>
      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ' +
      TONS[this.tom()],
  );
}
