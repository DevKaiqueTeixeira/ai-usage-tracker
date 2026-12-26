import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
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
import { RouterLink } from '@angular/router';
import { Observable, catchError, finalize, map, of, switchMap } from 'rxjs';

import { ChatService } from './services/chat.service';
import { ConsumoService } from './services/consumo.service';
import { descreverErroApi } from './services/erros-api';
import { formatarDolar, formatarQuantidade } from './formatacao';
import { TrechoGasto, resumirConsumo } from './resumo-chat';
import { AI_PROVIDERS, EFFORT_LEVELS, findLevel, findProvider } from './dados';
import { LogsService } from './services/logs.service';
import { ProgramadoresService } from './services/programadores.service';
import { AiProvider, ChatMessage, EffortLevelId, NovoRegistroLog, Programador, RegistroApi, Usage } from './types';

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
  imports: [DatePipe, RouterLink],
  templateUrl: '../html/pagina-chat.html',
})
export class PaginaChat {
  private readonly chatService = inject(ChatService);
  private readonly consumoService = inject(ConsumoService);
  private readonly programadoresService = inject(ProgramadoresService);
  private readonly logsService = inject(LogsService);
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
  /** Programadores cadastrados (GET /developers), para o select. */
  protected readonly programadores = signal<Programador[]>([]);
  protected readonly estadoProgramadores = signal<'carregando' | 'erro' | 'pronto'>('carregando');
  /** Quem está conversando: cada mensagem é gravada para esta pessoa. */
  protected readonly programadorId = signal('');

  // ---------- Valores derivados do estado ----------
  protected readonly ia = computed(() => findProvider(this.iaId()) ?? AI_PROVIDERS[0]);
  protected readonly resumo = computed(() => resumirConsumo(this.mensagens()));
  protected readonly programador = computed(() =>
    this.programadores().find((p) => p.developer_id === this.programadorId()),
  );
  protected readonly podeEnviar = computed(
    () => !this.enviando() && this.texto().trim().length > 0 && this.programador() !== undefined,
  );
  protected readonly dicaDoNivel = computed(() => DICA_DO_NIVEL[this.nivel()]);
  protected readonly legendaGasto = computed(() => {
    const eventos = this.resumo().eventos;
    if (eventos === 0) return 'Gasto desta conversa. Nenhuma resposta ainda.';
    return `Gasto desta conversa em ${eventos} ${eventos === 1 ? 'resposta' : 'respostas'}.`;
  });

  private readonly rolagem = viewChild.required<ElementRef<HTMLElement>>('rolagem');
  private readonly caixaTexto = viewChild.required<ElementRef<HTMLTextAreaElement>>('caixaTexto');
  private quadroAnimacao = 0;

  constructor() {
    this.carregarProgramadores();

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

  /** Busca quem pode conversar. Começa pela primeira pessoa da lista (em ordem alfabética). */
  protected carregarProgramadores(): void {
    this.estadoProgramadores.set('carregando');
    this.programadoresService
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.programadores.set(lista);
          if (!lista.some((p) => p.developer_id === this.programadorId())) {
            this.programadorId.set(lista[0]?.developer_id ?? '');
          }
          this.estadoProgramadores.set('pronto');
        },
        error: () => this.estadoProgramadores.set('erro'),
      });
  }

  /** Envia o texto da caixa. Chamado pelo botão Enviar e pela tecla Enter. */
  protected enviar(evento: Event): void {
    evento.preventDefault();
    if (!this.podeEnviar()) return;

    const prompt = this.texto().trim();
    this.texto.set('');
    // Limpa o campo direto também: se o Angular ainda não tinha desenhado o texto
    // digitado, o valor do binding não muda ('' → '') e a caixa ficaria com o texto antigo.
    this.caixaTexto().nativeElement.value = '';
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

  /**
   * 1. Pede a resposta simulada da IA (pode falhar de propósito).
   * 2. Se deu certo, grava o consumo como evento do case (POST /events).
   * 3. Dando certo ou não, grava a mensagem no log do chat (POST /logs).
   * 4. Mostra a resposta e se a gravação na API deu certo.
   */
  private pedirResposta(prompt: string): void {
    const programador = this.programador();
    if (!programador) return;
    this.enviando.set(true);
    const ia = this.ia();
    const nivel = this.nivel();
    const base = { developer_id: programador.developer_id, ai: ia.name, level: nivel, prompt };

    this.chatService
      .send({ prompt, providerId: ia.id, level: nivel })
      .pipe(
        switchMap((resposta) =>
          this.registrarEvento(ia, programador, resposta.usage).pipe(
            switchMap(({ registro, eventId }) =>
              this.registrarLog({
                ...base,
                status: 'success',
                tool: ia.tool,
                quantity: resposta.usage.quantity,
                unit: resposta.usage.unit,
                cost_usd: resposta.usage.costUsd,
                event_id: eventId,
              }).pipe(map((logGravado) => ({ resposta, registro: comAvisoDoLog(registro, logGravado) }))),
            ),
          ),
        ),
        finalize(() => this.enviando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ resposta, registro }) =>
          this.adicionarMensagem({
            role: 'assistant',
            content: resposta.content,
            status: 'success',
            usage: resposta.usage,
            registro,
          }),
        error: (erro: Error) => {
          this.adicionarMensagem({ role: 'assistant', content: erro.message, status: 'error', prompt });
          // A falha da IA também entra no log, sem consumo.
          this.registrarLog({ ...base, status: 'error', quantity: 0, cost_usd: 0 })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe();
        },
      });
  }

  /** Grava o consumo como um evento do case. Nunca dá erro: o resultado vira uma frase na tela. */
  private registrarEvento(
    ia: AiProvider,
    programador: Programador,
    consumo: Usage,
  ): Observable<{ registro: RegistroApi; eventId?: string }> {
    const eventId = crypto.randomUUID();
    return this.consumoService
      .registrarEvento({
        event_id: eventId,
        developer_id: programador.developer_id,
        tool: ia.tool,
        quantity: consumo.quantity,
        cost_usd: consumo.costUsd,
        timestamp: agoraSemMilissegundos(),
      })
      .pipe(
        map(() => ({
          eventId,
          registro: { status: 'ok', mensagem: `Gravado na API para ${programador.name} como ${ia.tool}.` } as RegistroApi,
        })),
        catchError((erro: HttpErrorResponse) =>
          of({ registro: { status: 'erro', mensagem: `A API não gravou: ${descreverErroApi(erro)}` } as RegistroApi }),
        ),
      );
  }

  /** Grava a mensagem no log. Devolve se deu certo; nunca dá erro. */
  private registrarLog(registro: NovoRegistroLog): Observable<boolean> {
    return this.logsService.registrar(registro).pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  private adicionarMensagem(
    dados: Pick<ChatMessage, 'role' | 'content' | 'status' | 'usage' | 'prompt' | 'registro'>,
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

/** Avisa na mensagem quando o evento foi gravado, mas o log não. */
function comAvisoDoLog(registro: RegistroApi, logGravado: boolean): RegistroApi {
  if (logGravado || registro.status === 'erro') return registro;
  return { status: 'erro', mensagem: `${registro.mensagem} Mas o log da mensagem não foi salvo.` };
}

/** "2026-12-24T21:40:05Z": sem milissegundos, no formato dos exemplos do case. */
function agoraSemMilissegundos(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}
