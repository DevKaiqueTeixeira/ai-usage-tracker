import { Component, ElementRef, afterRenderEffect, input, output, viewChild } from '@angular/core';

import { ChatMessage } from '../../../../core/models/chat-message.model';
import { AvatarComponent } from '../../../../shared/ui/avatar/avatar.component';
import { IconeComponent } from '../../../../shared/ui/icone/icone.component';
import { IndicadorDigitandoComponent } from '../../../../shared/ui/indicador-digitando/indicador-digitando.component';
import { BalaoMensagemComponent } from '../balao-mensagem/balao-mensagem.component';

const SUGESTOES = [
  'Explique o que é um signal no Angular',
  'Escreva um teste unitário para um service',
  'Como modelar uma tabela no DynamoDB?',
  'Revise esta função em Go',
];

/** Área rolável com as mensagens, o estado vazio e o "digitando". */
@Component({
  selector: 'app-lista-mensagens',
  imports: [AvatarComponent, BalaoMensagemComponent, IconeComponent, IndicadorDigitandoComponent],
  host: { class: 'block min-h-0' },
  template: `
    <div #rolagem class="h-full overflow-y-auto">
      <div class="mx-auto flex min-h-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
        @for (mensagem of mensagens(); track mensagem.id) {
          <app-balao-mensagem [mensagem]="mensagem" (tentarNovamente)="tentarNovamente.emit($event)" />
        } @empty {
          <div class="m-auto flex max-w-xl flex-col items-center text-center">
            <span
              class="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700
                     text-white shadow-lg shadow-violet-600/30"
            >
              <app-icone nome="faisca" [tamanho]="26" />
            </span>
            <h2 class="mt-5 text-2xl font-semibold tracking-tight text-neutral-900">
              Como posso ajudar hoje?
            </h2>
            <p class="mt-2 text-sm text-neutral-500">
              Conversando com <span class="font-medium text-neutral-800">{{ nomeModelo() }}</span>.
              Escolha uma sugestão ou escreva seu próprio prompt.
            </p>
            <div class="mt-6 grid w-full gap-2 sm:grid-cols-2">
              @for (sugestao of sugestoes; track sugestao) {
                <button
                  type="button"
                  class="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-left text-sm text-neutral-700
                         transition hover:border-violet-300 hover:bg-violet-50/50 hover:text-violet-800"
                  (click)="sugestaoEscolhida.emit(sugestao)"
                >
                  {{ sugestao }}
                </button>
              }
            </div>
          </div>
        }

        @if (digitando()) {
          <div class="flex items-center gap-3">
            <app-avatar [texto]="nomeModelo()" />
            <div class="rounded-2xl rounded-tl-md bg-neutral-100 px-4 py-3">
              <app-indicador-digitando [rotulo]="nomeModelo() + ' está digitando'" />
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
  readonly nomeModelo = input('IA');
  readonly sugestaoEscolhida = output<string>();
  readonly tentarNovamente = output<ChatMessage>();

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
