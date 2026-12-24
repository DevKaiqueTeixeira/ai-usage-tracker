import { Component, computed, input } from '@angular/core';

export type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'escuro';
export type TamanhoBotao = 'md' | 'sm' | 'icone';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ' +
  'active:scale-[.98] disabled:pointer-events-none disabled:opacity-40';

const VARIANTES: Record<VarianteBotao, string> = {
  primario: 'bg-violet-600 text-white shadow-sm shadow-violet-600/30 hover:bg-violet-500',
  secundario: 'border border-neutral-200 bg-white text-neutral-800 hover:border-violet-300 hover:text-violet-700',
  fantasma: 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900',
  escuro: 'text-neutral-400 hover:bg-white/10 hover:text-white',
};

const TAMANHOS: Record<TamanhoBotao, string> = {
  md: 'h-10 px-4 text-sm',
  sm: 'h-8 px-3 text-xs',
  icone: 'size-10',
};

@Component({
  selector: 'app-botao',
  template: `
    <button
      [type]="tipo()"
      [disabled]="desabilitado()"
      [attr.aria-label]="rotuloAcessivel() || null"
      [class]="classes()"
    >
      <ng-content />
    </button>
  `,
})
export class BotaoComponent {
  readonly variante = input<VarianteBotao>('primario');
  readonly tamanho = input<TamanhoBotao>('md');
  readonly tipo = input<'button' | 'submit'>('button');
  readonly desabilitado = input(false);
  /** Texto lido por leitores de tela (obrigatório em botões só com ícone). */
  readonly rotuloAcessivel = input('');

  protected readonly classes = computed(
    () => `${BASE} ${VARIANTES[this.variante()]} ${TAMANHOS[this.tamanho()]}`,
  );
}
