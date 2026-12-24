import { Component, ElementRef, afterRenderEffect, input, output, viewChild } from '@angular/core';

import { ChatMessage } from '../../../../core/models/chat-message.model';
import { IndicadorDigitandoComponent } from '../../../../shared/ui/indicador-digitando/indicador-digitando.component';
import { BalaoMensagemComponent } from '../balao-mensagem/balao-mensagem.component';

const SUGESTOES = [
  'Explique o que é um signal no Angular',
  'Escreva um teste unitário para um service',
  'Como modelar eventos de consumo no DynamoDB?',
  'Revise esta função em Go',
];

/** Área rolável com as mensagens, o estado vazio e o "digitando". */
@Component({
  selector: 'app-lista-mensagens',
  imports: [BalaoMensagemComponent, IndicadorDigitandoComponent],
  host: { class: 'block min-h-0' },
  template: `
    <div #rolagem class="h-full overflow-y-auto">
      <div class="mx-auto flex min-h-full max-w-3xl flex-col gap-7 px-5 py-8 sm:px-8">
        @for (mensagem of mensagens(); track mensagem.id) {
          <app-balao-mensagem [mensagem]="mensagem" (reenviar)="reenviar.emit($event)" />
        } @empty {
          <div class="my-auto max-w-lg">
            <h2 class="text-[26px] font-semibold leading-tight tracking-tight text-tinta">
              Converse com {{ nomeIa() }}
            </h2>
            <p class="mt-2 text-[15px] leading-relaxed text-grafite">
              Cada resposta mostra quanto consumiu e entra na fita de gasto lá em cima.
              Troque de IA ou de nível nos botões ao lado de Enviar.
            </p>
            <ul class="mt-6 border-t border-linha">
              @for (sugestao of sugestoes; track sugestao) {
                <li class="border-b border-linha">
                  <button
                    type="button"
                    class="w-full py-3 text-left text-[15px] text-tinta transition-colors hover:text-violeta
                           focus-visible:outline-2 focus-visible:outline-violeta"
                    (click)="sugestaoEscolhida.emit(sugestao)"
                  >
                    {{ sugestao }}
                  </button>
                </li>
              }
            </ul>
          </div>
        }

        @if (digitando()) {
          <div>
            <p class="text-sm font-semibold text-tinta">{{ nomeIa() }}</p>
            <div class="mt-2">
              <app-indicador-digitando [rotulo]="nomeIa() + ' está respondendo'" />
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class ListaMensagensComponent {
  readonly mensagens = input.required<ChatMessage[]>();
  readonly digitando = input(false);
  readonly nomeIa = input('IA');
  readonly sugestaoEscolhida = output<string>();
  readonly reenviar = output<ChatMessage>();

  protected readonly sugestoes = SUGESTOES;
  private readonly rolagem = viewChild.required<ElementRef<HTMLElement>>('rolagem');

  constructor() {
    // Sempre que chega mensagem nova, rola até o fim.
    afterRenderEffect(() => {
      this.mensagens();
      this.digitando();
      const elemento = this.rolagem().nativeElement;
      elemento.scrollTo({ top: elemento.scrollHeight, behavior: 'smooth' });
    });
  }
}
