import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';

import { DolarPipe } from '../../../../shared/pipes/dolar.pipe';

const DURACAO_MS = 600;

/**
 * Mostra quanto a conversa já gastou. Quando o valor sobe,
 * o número "corre" até o novo total (sem animação se o sistema pedir menos movimento).
 */
@Component({
  selector: 'app-medidor-consumo',
  imports: [DolarPipe],
  host: { class: 'block' },
  template: `
    <!-- O número animado fica escondido do leitor de tela; ele lê só o valor final. -->
    <p class="text-[40px] font-semibold leading-none tracking-[-0.03em] text-tinta" aria-hidden="true">
      {{ valorExibido() | dolar }}
    </p>
    <p class="sr-only" aria-live="polite">Gasto na conversa: {{ custoTotal() | dolar }}</p>
    <p class="mt-1.5 text-sm text-grafite">{{ legenda() }}</p>
  `,
})
export class MedidorConsumoComponent {
  readonly custoTotal = input.required<number>();
  readonly eventos = input.required<number>();

  protected readonly valorExibido = signal(0);
  protected readonly legenda = computed(() => {
    const eventos = this.eventos();
    if (eventos === 0) return 'Gasto desta conversa. Nenhuma resposta ainda.';
    return `Gasto desta conversa em ${eventos} ${eventos === 1 ? 'resposta' : 'respostas'}.`;
  });
  private quadro = 0;

  constructor() {
    effect(() => this.animarAte(this.custoTotal()));
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.quadro));
  }

  private animarAte(destino: number): void {
    cancelAnimationFrame(this.quadro);
    const inicio = this.valorExibido();
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (semMovimento || destino <= inicio) {
      this.valorExibido.set(destino);
      return;
    }

    const comeco = performance.now();
    const passo = (agora: number) => {
      const progresso = Math.min((agora - comeco) / DURACAO_MS, 1);
      const suavizado = 1 - (1 - progresso) ** 3;
      this.valorExibido.set(inicio + (destino - inicio) * suavizado);
      if (progresso < 1) this.quadro = requestAnimationFrame(passo);
    };
    this.quadro = requestAnimationFrame(passo);
  }
}
