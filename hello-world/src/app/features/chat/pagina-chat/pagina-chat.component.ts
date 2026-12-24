import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { AI_PROVIDERS, findProvider } from '../../../core/data/ai-providers';
import { EffortLevelId } from '../../../core/models/ai-provider.model';
import { ChatMessage } from '../../../core/models/chat-message.model';
import { ChatService } from '../../../core/services/chat.service';
import { BotaoComponent } from '../../../shared/ui/botao/botao.component';
import { CampoPromptComponent } from '../componentes/campo-prompt/campo-prompt.component';
import { FitaGastoComponent } from '../componentes/fita-gasto/fita-gasto.component';
import { ListaMensagensComponent } from '../componentes/lista-mensagens/lista-mensagens.component';
import { MedidorConsumoComponent } from '../componentes/medidor-consumo/medidor-consumo.component';
import { SeletorIaComponent } from '../componentes/seletor-ia/seletor-ia.component';
import { resumirConsumo } from '../resumo-consumo';

const DICA_NIVEL: Record<EffortLevelId, string> = {
  baixo: 'O nível baixo consome cerca de metade do médio.',
  medio: 'O nível médio é o consumo padrão.',
  alto: 'O nível alto consome cerca do dobro do médio.',
};

/** Tela de chat simulado: junta os componentes e guarda o estado da conversa. */
@Component({
  selector: 'app-pagina-chat',
  imports: [
    BotaoComponent,
    CampoPromptComponent,
    FitaGastoComponent,
    ListaMensagensComponent,
    MedidorConsumoComponent,
    SeletorIaComponent,
  ],
  host: { class: 'flex min-h-0 flex-1 flex-col bg-papel md:mx-2 md:rounded-t-2xl' },
  template: `
    <header class="border-b border-linha">
      <div class="mx-auto max-w-3xl px-5 pb-5 pt-6 sm:px-8">
        <div class="flex items-start justify-between gap-4">
          <app-medidor-consumo [custoTotal]="resumo().custoTotal" [eventos]="resumo().eventos" />
          @if (mensagens().length > 0) {
            <app-botao variante="fantasma" tamanho="sm" [desabilitado]="enviando()" (click)="limpar()">
              Começar nova conversa
            </app-botao>
          }
        </div>
        <app-fita-gasto class="mt-4" [trechos]="resumo().trechos" />
      </div>
    </header>

    <app-lista-mensagens
      class="flex-1"
      [mensagens]="mensagens()"
      [digitando]="enviando()"
      [nomeIa]="ia().name"
      (sugestaoEscolhida)="textoPrompt.set($event)"
      (reenviar)="reenviar($event)"
    />

    <footer class="mx-auto w-full max-w-3xl px-5 pb-4 sm:px-8">
      <app-campo-prompt
        [enviando]="enviando()"
        [nomeIa]="ia().name"
        [(texto)]="textoPrompt"
        (enviar)="enviar($event)"
      >
        <app-seletor-ia [desabilitado]="enviando()" [(iaId)]="iaId" [(nivel)]="nivel" />
      </app-campo-prompt>
      <p class="mt-2 text-xs text-grafite">
        {{ ia().name }} cobra em {{ ia().unit }}. {{ dicaNivel() }}
        As respostas são simuladas, e cerca de 3 em 10 falham de propósito.
      </p>
    </footer>
  `,
})
export class PaginaChatComponent {
  private readonly chatService = inject(ChatService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly iaId = signal(AI_PROVIDERS[0].id);
  protected readonly nivel = signal<EffortLevelId>('medio');
  protected readonly ia = computed(() => findProvider(this.iaId()) ?? AI_PROVIDERS[0]);
  protected readonly dicaNivel = computed(() => DICA_NIVEL[this.nivel()]);

  protected readonly mensagens = signal<ChatMessage[]>([]);
  protected readonly resumo = computed(() => resumirConsumo(this.mensagens()));
  protected readonly enviando = signal(false);
  protected readonly textoPrompt = signal('');

  protected enviar(prompt: string): void {
    this.adicionarMensagem({ role: 'user', content: prompt, status: 'success' });
    this.pedirResposta(prompt);
  }

  protected reenviar(mensagemComErro: ChatMessage): void {
    if (!mensagemComErro.prompt) return;
    this.mensagens.update((lista) => lista.filter((m) => m.id !== mensagemComErro.id));
    this.pedirResposta(mensagemComErro.prompt);
  }

  protected limpar(): void {
    this.mensagens.set([]);
  }

  private pedirResposta(prompt: string): void {
    this.enviando.set(true);

    this.chatService
      .send({ prompt, providerId: this.ia().id, level: this.nivel() })
      .pipe(
        finalize(() => this.enviando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (resposta) =>
          this.adicionarMensagem({
            role: 'assistant',
            content: resposta.content,
            status: 'success',
            usage: resposta.usage,
          }),
        error: (erro: Error) =>
          this.adicionarMensagem({ role: 'assistant', content: erro.message, status: 'error', prompt }),
      });
  }

  private adicionarMensagem(
    dados: Pick<ChatMessage, 'role' | 'content' | 'status' | 'usage' | 'prompt'>,
  ): void {
    this.mensagens.update((lista) => [
      ...lista,
      {
        ...dados,
        id: crypto.randomUUID(),
        providerId: this.ia().id,
        providerName: this.ia().name,
        level: this.nivel(),
        createdAt: new Date(),
      },
    ]);
  }
}
