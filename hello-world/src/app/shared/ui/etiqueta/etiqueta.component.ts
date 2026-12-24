import { Component, computed, input } from '@angular/core';

export type TomEtiqueta = 'claro' | 'escuro' | 'erro';

const TONS: Record<TomEtiqueta, string> = {
  claro: 'bg-lavanda text-violeta',
  escuro: 'bg-white/10 text-neutral-300',
  erro: 'bg-red-50 text-red-700',
};

/** Pequena etiqueta de texto (ex.: "fictícia"). */
@Component({
  selector: 'app-etiqueta',
  template: `<span [class]="classes()"><ng-content /></span>`,
})
export class EtiquetaComponent {
  readonly tom = input<TomEtiqueta>('claro');

  protected readonly classes = computed(
    () => 'inline-flex items-center rounded px-1.5 py-px text-[11px] font-medium ' + TONS[this.tom()],
  );
}
