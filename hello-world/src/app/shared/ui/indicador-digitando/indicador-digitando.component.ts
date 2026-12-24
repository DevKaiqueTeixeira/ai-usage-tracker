import { Component, input } from '@angular/core';

/** Três pontinhos animados, usados enquanto a IA "está digitando". */
@Component({
  selector: 'app-indicador-digitando',
  template: `
    <span class="inline-flex items-center gap-1" role="status" [attr.aria-label]="rotulo()">
      <span class="size-1.5 animate-bounce rounded-full bg-violet-500"></span>
      <span class="size-1.5 animate-bounce rounded-full bg-violet-500 [animation-delay:150ms]"></span>
      <span class="size-1.5 animate-bounce rounded-full bg-violet-500 [animation-delay:300ms]"></span>
    </span>
  `,
})
export class IndicadorDigitandoComponent {
  readonly rotulo = input('Digitando');
}
