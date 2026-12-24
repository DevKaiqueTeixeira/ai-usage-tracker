import { DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { ChatMessage } from '../../../../core/models/chat-message.model';
import { AvatarComponent } from '../../../../shared/ui/avatar/avatar.component';
import { BotaoComponent } from '../../../../shared/ui/botao/botao.component';
import { EtiquetaComponent } from '../../../../shared/ui/etiqueta/etiqueta.component';
import { IconeComponent } from '../../../../shared/ui/icone/icone.component';

/** Uma mensagem do chat: do usuário (direita, roxa) ou da IA (esquerda, com avatar). */
@Component({
  selector: 'app-balao-mensagem',
  imports: [AvatarComponent, BotaoComponent, DatePipe, EtiquetaComponent, IconeComponent],
  template: `
    @if (doUsuario()) {
      <div class="flex justify-end">
        <div class="max-w-[85%] sm:max-w-[75%]">
          <p
            class="whitespace-pre-wrap rounded-2xl rounded-br-md bg-violet-600 px-4 py-2.5 text-[15px]
                   leading-relaxed text-white shadow-sm shadow-violet-600/20"
          >{{ mensagem().content }}</p>
          <p class="mt-1 text-right text-[11px] text-neutral-400">
            {{ mensagem().createdAt | date: 'HH:mm' }}
          </p>
        </div>
      </div>
    } @else {
      <div class="flex gap-3">
        <app-avatar [texto]="mensagem().modelName" [tom]="comErro() ? 'escuro' : 'marca'" />
        <div class="min-w-0 flex-1">
          <div class="mb-1 flex items-center gap-2">
            <span class="text-sm font-semibold text-neutral-900">{{ mensagem().modelName }}</span>
            <span class="text-[11px] text-neutral-400">{{ mensagem().createdAt | date: 'HH:mm' }}</span>
            <app-etiqueta [tom]="comErro() ? 'erro' : 'sucesso'">
              {{ comErro() ? 'Erro' : 'Sucesso' }}
            </app-etiqueta>
          </div>

          @if (comErro()) {
            <div class="flex flex-wrap items-center gap-3 rounded-xl border border-red-100 bg-red-50/60 px-4 py-3">
              <app-icone nome="alerta" class="text-red-500" />
              <p class="flex-1 text-sm text-red-800">{{ mensagem().content }}</p>
              @if (mensagem().prompt) {
                <app-botao variante="secundario" tamanho="sm" (click)="tentarNovamente.emit(mensagem())">
                  <app-icone nome="recarregar" [tamanho]="14" />
                  Tentar novamente
                </app-botao>
              }
            </div>
          } @else {
            <p class="whitespace-pre-wrap text-[15px] leading-relaxed text-neutral-700">{{ mensagem().content }}</p>
          }
        </div>
      </div>
    }
  `,
})
export class BalaoMensagemComponent {
  readonly mensagem = input.required<ChatMessage>();
  readonly tentarNovamente = output<ChatMessage>();

  protected readonly doUsuario = computed(() => this.mensagem().role === 'user');
  protected readonly comErro = computed(() => this.mensagem().status === 'error');
}
