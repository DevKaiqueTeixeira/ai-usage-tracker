import { Component, computed, input, model, output } from '@angular/core';

import { BotaoComponent } from '../../../../shared/ui/botao/botao.component';
import { IconeComponent } from '../../../../shared/ui/icone/icone.component';

/** Caixa de texto do prompt com botão de enviar. Enter envia, Shift+Enter quebra linha. */
@Component({
  selector: 'app-campo-prompt',
  imports: [BotaoComponent, IconeComponent],
  template: `
    <form
      class="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-neutral-200 bg-white p-2 pl-4
             shadow-lg shadow-neutral-900/5 transition focus-within:border-violet-400 focus-within:ring-4
             focus-within:ring-violet-100"
      (submit)="enviarPrompt($event)"
    >
      <textarea
        rows="1"
        class="field-sizing-content max-h-48 min-h-10 flex-1 resize-none bg-transparent py-2 text-[15px]
               text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
        [placeholder]="'Envie uma mensagem para ' + nomeModelo() + '…'"
        aria-label="Prompt"
        [value]="texto()"
        (input)="texto.set($any($event.target).value)"
        (keydown.enter)="aoPressionarEnter($any($event))"
      ></textarea>
      <app-botao tipo="submit" tamanho="icone" rotuloAcessivel="Enviar" [desabilitado]="!podeEnviar()">
        <app-icone nome="enviar" />
      </app-botao>
    </form>
    <p class="mt-2 text-center text-[11px] text-neutral-400">
      Ambiente simulado: as respostas são geradas localmente e podem falhar de propósito.
    </p>
  `,
})
export class CampoPromptComponent {
  readonly enviando = input(false);
  readonly nomeModelo = input('IA');
  /** Texto digitado. É um model para o pai poder preencher (ex.: sugestões). */
  readonly texto = model('');
  readonly enviar = output<string>();

  protected readonly podeEnviar = computed(() => !this.enviando() && this.texto().trim().length > 0);

  protected aoPressionarEnter(evento: KeyboardEvent): void {
    if (evento.shiftKey) return;
    this.enviarPrompt(evento);
  }

  protected enviarPrompt(evento: Event): void {
    evento.preventDefault();
    if (!this.podeEnviar()) return;

    this.enviar.emit(this.texto().trim());
    this.texto.set('');
  }
}
