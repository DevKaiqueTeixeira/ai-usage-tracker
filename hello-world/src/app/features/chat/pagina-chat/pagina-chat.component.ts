import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { AI_PROVIDERS } from '../../../core/data/ai-providers';
import { AiProvider } from '../../../core/models/ai-provider.model';
import { ChatMessage } from '../../../core/models/chat-message.model';
import { ChatService } from '../../../core/services/chat.service';
import { BotaoComponent } from '../../../shared/ui/botao/botao.component';
import { IconeComponent } from '../../../shared/ui/icone/icone.component';
import { CampoPromptComponent } from '../componentes/campo-prompt/campo-prompt.component';
import { ListaMensagensComponent } from '../componentes/lista-mensagens/lista-mensagens.component';
import { SeletorIaComponent } from '../componentes/seletor-ia/seletor-ia.component';

/** Tela de chat simulado: junta os componentes e guarda o estado da conversa. */
@Component({
  selector: 'app-pagina-chat',
  imports: [
    BotaoComponent,
    CampoPromptComponent,
    IconeComponent,
    ListaMensagensComponent,
    SeletorIaComponent,
  ],
  host: { class: 'flex min-h-0 flex-1 flex-col bg-white' },
  template: `
    <header
      class="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3 sm:px-6"
    >
      <app-seletor-ia
        [ferramentas]="ferramentas"
        [desabilitado]="enviando()"
        [(ferramentaId)]="ferramentaId"
        [(modeloId)]="modeloId"
      />
      <app-botao
        variante="fantasma"
        tamanho="sm"
        [desabilitado]="enviando() || mensagens().length === 0"
        (click)="limpar()"
      >
        <app-icone nome="lixeira" [tamanho]="14" />
        Limpar conversa
      </app-botao>
    </header>

    <app-lista-mensagens
      class="flex-1"
      [mensagens]="mensagens()"
      [digitando]="enviando()"
      [nomeModelo]="nomeModelo()"
      (sugestaoEscolhida)="textoPrompt.set($event)"
      (tentarNovamente)="tentarNovamente($event)"
    />

    <footer class="px-4 pb-4 sm:px-6">
      <app-campo-prompt
        [enviando]="enviando()"
        [nomeModelo]="nomeModelo()"
        [(texto)]="textoPrompt"
        (enviar)="enviar($event)"
      />
    </footer>
  `,
})
export class PaginaChatComponent {
  private readonly chatService = inject(ChatService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly ferramentas = AI_PROVIDERS;
  protected readonly ferramentaId = signal<string>(AI_PROVIDERS[0].id);
  protected readonly ferramenta = computed<AiProvider>(
    () => AI_PROVIDERS.find((f) => f.id === this.ferramentaId()) ?? AI_PROVIDERS[0],
  );
  /** Ao trocar de ferramenta, volta para o primeiro modelo dela. */
  protected readonly modeloId = linkedSignal(() => this.ferramenta().models[0].id);
  protected readonly nomeModelo = computed(
    () => this.ferramenta().models.find((m) => m.id === this.modeloId())?.name ?? this.modeloId(),
  );

  protected readonly mensagens = signal<ChatMessage[]>([]);
  protected readonly enviando = signal(false);
  protected readonly textoPrompt = signal('');

  protected enviar(prompt: string): void {
    this.adicionarMensagem({ role: 'user', content: prompt, status: 'success' });
    this.pedirResposta(prompt);
  }

  protected tentarNovamente(mensagemComErro: ChatMessage): void {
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
      .send({ prompt, providerId: this.ferramenta().id, modelId: this.modeloId() })
      .pipe(
        finalize(() => this.enviando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (resposta) =>
          this.adicionarMensagem({ role: 'assistant', content: resposta.content, status: 'success' }),
        error: (erro: Error) =>
          this.adicionarMensagem({ role: 'assistant', content: erro.message, status: 'error', prompt }),
      });
  }

  private adicionarMensagem(
    dados: Pick<ChatMessage, 'role' | 'content' | 'status' | 'prompt'>,
  ): void {
    this.mensagens.update((lista) => [
      ...lista,
      {
        ...dados,
        id: crypto.randomUUID(),
        providerId: this.ferramenta().id,
        modelId: this.modeloId(),
        modelName: this.nomeModelo(),
        createdAt: new Date(),
      },
    ]);
  }
}
