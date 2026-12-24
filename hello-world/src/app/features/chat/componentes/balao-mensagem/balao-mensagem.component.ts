import { DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { findLevel } from '../../../../core/data/ai-providers';
import { ChatMessage } from '../../../../core/models/chat-message.model';
import { DolarPipe } from '../../../../shared/pipes/dolar.pipe';
import { QuantidadePipe } from '../../../../shared/pipes/quantidade.pipe';
import { BotaoComponent } from '../../../../shared/ui/botao/botao.component';
import { IconeComponent } from '../../../../shared/ui/icone/icone.component';

/**
 * Uma mensagem do chat.
 * Usuário: balão violeta à direita. IA: texto à esquerda com o consumo logo abaixo.
 * Mensagens novas entram com um leve deslize (só na chegada).
 */
@Component({
  selector: 'app-balao-mensagem',
  imports: [BotaoComponent, DatePipe, DolarPipe, IconeComponent, QuantidadePipe],
  host: {
    class: 'block transition duration-300 ease-out starting:translate-y-2 starting:opacity-0',
  },
  template: `
    @if (doUsuario()) {
      <div class="flex justify-end">
        <p
          class="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-violeta px-4 py-2.5 text-[15px]
                 leading-relaxed text-papel sm:max-w-[70%]"
        >{{ mensagem().content }}</p>
      </div>
    } @else if (comErro()) {
      <div class="border-l-2 border-red-600 pl-4">
        <p class="text-sm font-semibold text-tinta">
          {{ mensagem().providerName }}
          <span class="ml-1 font-normal text-grafite">nível {{ nomeNivel() }}</span>
        </p>
        <p class="mt-1 max-w-prose text-[15px] leading-relaxed text-red-800">{{ mensagem().content }}</p>
        @if (mensagem().prompt) {
          <app-botao
            class="mt-3 inline-block"
            variante="secundario"
            tamanho="sm"
            (click)="reenviar.emit(mensagem())"
          >
            <app-icone nome="recarregar" [tamanho]="14" />
            Reenviar prompt
          </app-botao>
        }
      </div>
    } @else {
      <div>
        <p class="text-sm font-semibold text-tinta">
          {{ mensagem().providerName }}
          <span class="ml-1 font-normal text-grafite">
            nível {{ nomeNivel() }}, {{ mensagem().createdAt | date: 'HH:mm' }}
          </span>
        </p>
        <p class="mt-1 max-w-prose whitespace-pre-wrap text-[15px] leading-relaxed text-tinta/85">{{ mensagem().content }}</p>
        @if (mensagem().usage; as consumo) {
          <p class="mt-2 text-[13px] text-grafite">
            Consumiu {{ consumo.quantity | quantidade: consumo.unit }}, custo de
            <span class="font-semibold text-violeta">{{ consumo.costUsd | dolar }}</span>
          </p>
        }
      </div>
    }
  `,
})
export class BalaoMensagemComponent {
  readonly mensagem = input.required<ChatMessage>();
  readonly reenviar = output<ChatMessage>();

  protected readonly doUsuario = computed(() => this.mensagem().role === 'user');
  protected readonly comErro = computed(() => this.mensagem().status === 'error');
  protected readonly nomeNivel = computed(() => findLevel(this.mensagem().level).name.toLowerCase());
}
