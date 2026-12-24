import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { ChatService } from './chat.service';
import { formatarDolar, formatarQuantidade } from './formatacao';
import { TrechoGasto, resumirConsumo } from './resumo-chat';
import { AI_PROVIDERS, EFFORT_LEVELS, findLevel, findProvider } from './dados';
import { ChatMessage, EffortLevelId } from './tipos';

const SUGESTOES = [
  'Explique o que é um signal no Angular',
  'Escreva um teste unitário para um service',
  'Como modelar eventos de consumo no DynamoDB?',
  'Revise esta função em Go',
];

const DICA_DO_NIVEL: Record<EffortLevelId, string> = {
  baixo: 'O nível baixo consome cerca de metade do médio.',
  medio: 'O nível médio é o consumo padrão.',
  alto: 'O nível alto consome cerca do dobro do médio.',
};

/** Duração da animação do total gasto. */
const ANIMACAO_MS = 600;

/**
 * Tela de chat simulado (extra, não pedida no case).
 * Visual: html/pagina-chat.html  |  Estilos: css/chat.css
 */
@Component({
  selector: 'app-pagina-chat',
  imports: [DatePipe],
  templateUrl: '../html/pagina-chat.html',
})
export class PaginaChat {
  private readonly chatService = inject(ChatService);
  private readonly destroyRef = inject(DestroyRef);

  // Listas fixas usadas no HTML
  protected readonly ias = AI_PROVIDERS;
  protected readonly niveis = EFFORT_LEVELS;
  protected readonly sugestoes = SUGESTOES;

  // Funções de formatação usadas no HTML
  protected readonly formatarDolar = formatarDolar;
  protected readonly formatarQuantidade = formatarQuantidade;

  // ---------- Estado da tela ----------
  protected readonly iaId = signal(AI_PROVIDERS[0].id);
  protected readonly nivel = signal<EffortLevelId>('medio');
  protected readonly texto = signal('');
  protected readonly mensagens = signal<ChatMessage[]>([]);
  protected readonly enviando = signal(false);
  /** Valor mostrado no topo; "corre" até o total real quando ele sobe. */
  protected readonly valorExibido = signal(0);

  // ---------- Valores derivados do estado ----------
  protected readonly ia = computed(() => findProvider(this.iaId()) ?? AI_PROVIDERS[0]);
  protected readonly resumo = computed(() => resumirConsumo(this.mensagens()));
  protected readonly podeEnviar = computed(() => !this.enviando() && this.texto().trim().length > 0);
  protected readonly dicaDoNivel = computed(() => DICA_DO_NIVEL[this.nivel()]);
  protected readonly legendaGasto = computed(() => {
    const eventos = this.resumo().eventos;
    if (eventos === 0) return 'Gasto desta conversa. Nenhuma resposta ainda.';
    return `Gasto desta conversa em ${eventos} ${eventos === 1 ? 'resposta' : 'respostas'}.`;
  });

  private readonly rolagem = viewChild.required<ElementRef<HTMLElement>>('rolagem');
  private quadroAnimacao = 0;

  constructor() {
    // Quando o total muda, anima o número até o novo valor.
    effect(() => this.animarTotalAte(this.resumo().custoTotal));
    this.destroyRef.onDestroy(() => cancelAnimationFrame(this.quadroAnimacao));

    // Sempre que chega mensagem nova, rola a conversa até o fim.
    afterRenderEffect(() => {
      this.mensagens();
      this.enviando();
      const conversa = this.rolagem().nativeElement;
      conversa.scrollTo({ top: conversa.scrollHeight, behavior: 'smooth' });
    });
  }

  // ---------- Ações da tela ----------

  /** Envia o texto da caixa. Chamado pelo botão Enviar e pela tecla Enter. */
  protected enviar(evento: Event): void {
    evento.preventDefault();
    if (!this.podeEnviar()) return;

    const prompt = this.texto().trim();
    this.texto.set('');
    this.adicionarMensagem({ role: 'user', content: prompt, status: 'success' });
    this.pedirResposta(prompt);
  }

  /** Enter envia; Shift+Enter quebra a linha. */
  protected aoPressionarEnter(evento: KeyboardEvent): void {
    if (!evento.shiftKey) this.enviar(evento);
  }

  /** Tira a mensagem de erro e pede a resposta de novo, com o mesmo prompt. */
  protected reenviar(mensagemComErro: ChatMessage): void {
    if (!mensagemComErro.prompt) return;
    this.mensagens.update((lista) => lista.filter((m) => m.id !== mensagemComErro.id));
    this.pedirResposta(mensagemComErro.prompt);
  }

  protected limpar(): void {
    this.mensagens.set([]);
  }

  // ---------- Ajudantes usados no HTML ----------

  /**
   * Parte do total que o trecho da fita representa (de 0 a 1).
   * Os pesos precisam somar 1: com soma menor, o flex não preenche a fita inteira.
   */
  protected pesoDoTrecho(trecho: TrechoGasto): number {
    const total = this.resumo().custoTotal;
    return total > 0 ? trecho.custo / total : 0;
  }

  protected nomeDaIa(id: string): string {
    return findProvider(id)?.name ?? id;
  }

  protected nomeDoNivel(id: EffortLevelId): string {
    return findLevel(id).name.toLowerCase();
  }

  // ---------- Internos ----------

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

  private adicionarMensagem(dados: Pick<ChatMessage, 'role' | 'content' | 'status' | 'usage' | 'prompt'>): void {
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

  /** Faz o número do topo subir suavemente até o novo total. */
  private animarTotalAte(destino: number): void {
    cancelAnimationFrame(this.quadroAnimacao);
    const inicio = this.valorExibido();
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (semMovimento || destino <= inicio) {
      this.valorExibido.set(destino);
      return;
    }

    const comeco = performance.now();
    const passo = (agora: number) => {
      const progresso = Math.min((agora - comeco) / ANIMACAO_MS, 1);
      const suavizado = 1 - (1 - progresso) ** 3;
      this.valorExibido.set(inicio + (destino - inicio) * suavizado);
      if (progresso < 1) this.quadroAnimacao = requestAnimationFrame(passo);
    };
    this.quadroAnimacao = requestAnimationFrame(passo);
  }
}
