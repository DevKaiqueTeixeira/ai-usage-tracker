import { Component, computed, input, model, output } from '@angular/core';

import { BotaoComponent } from '../../../../shared/ui/botao/botao.component';

/**
 * Caixa de texto do prompt com botão de enviar. Enter envia, Shift+Enter quebra linha.
 * O que for colocado dentro da tag (ex.: o seletor de IA) aparece na barra de baixo, ao lado do Enviar.
 */
@Component({
  selector: 'app-campo-prompt',
  imports: [BotaoComponent],
  template: `
    <form
      class="rounded-xl border border-linha bg-papel transition-colors focus-within:border-violeta"
      (submit)="enviarPrompt($event)"
    >
      <textarea
        rows="2"
        class="field-sizing-content block max-h-48 min-h-14 w-full resize-none bg-transparent px-4 pt-3 text-[15px]
               text-tinta placeholder:text-grafite/70 focus:outline-none"
        [placeholder]="'Mensagem para ' + nomeIa()"
        aria-label="Prompt"
        [value]="texto()"
        (input)="texto.set($any($event.target).value)"
        (keydown.enter)="aoPressionarEnter($any($event))"
      ></textarea>
      <div class="flex flex-wrap items-center gap-2 p-2 pl-3">
        <ng-content />
        <app-botao class="ml-auto" tipo="submit" [desabilitado]="!podeEnviar()">Enviar</app-botao>
      </div>
    </form>
  `,
})
export class CampoPromptComponent {
  readonly enviando = input(false);
  readonly nomeIa = input('IA');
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
