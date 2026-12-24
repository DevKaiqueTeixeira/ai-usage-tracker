import { Component, computed, input } from '@angular/core';

export type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'escuro';
export type TamanhoBotao = 'md' | 'sm' | 'icone';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ' +
  'disabled:pointer-events-none disabled:opacity-40';

const VARIANTES: Record<VarianteBotao, string> = {
  primario: 'bg-violeta text-papel hover:bg-violeta-escuro',
  secundario: 'border border-linha bg-papel text-tinta hover:border-violeta hover:text-violeta',
  fantasma: 'text-grafite hover:bg-lavanda hover:text-violeta',
  escuro: 'text-neutral-400 hover:bg-white/10 hover:text-papel focus-visible:outline-violeta-vivo',
};

const TAMANHOS: Record<TamanhoBotao, string> = {
  md: 'h-10 px-4 text-sm',
  sm: 'h-8 px-3 text-[13px]',
  icone: 'size-9',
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
