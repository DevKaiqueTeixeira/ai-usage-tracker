import { Component, computed, signal } from '@angular/core';

import { GRUPOS, Pergunta, PerguntaMultipla, TEMAS, TemaEstudo } from './estudos/temas';

/**
 * Tela Estudos (extra e temporária): escolha um tema, leia o resumo e responda às perguntas.
 * Múltipla escolha mostra na hora se acertou; perguntas abertas mostram a resposta modelo.
 * O conteúdo fica em estudos/temas.ts. Visual: html/pagina-estudos.html | Estilos: css/estudos.css
 */
@Component({
  selector: 'app-pagina-estudos',
  templateUrl: '../html/pagina-estudos.html',
})
export class PaginaEstudos {
  protected readonly grupos = GRUPOS.map((grupo) => ({ grupo, temas: TEMAS.filter((t) => t.grupo === grupo) }));

  protected readonly temaId = signal(TEMAS[0].id);
  protected readonly tema = computed<TemaEstudo>(() => TEMAS.find((t) => t.id === this.temaId()) ?? TEMAS[0]);

  /** Opção escolhida em cada pergunta de múltipla escolha, por "tema:índice". */
  protected readonly escolhas = signal<Record<string, number>>({});
  /** Perguntas abertas com a resposta modelo à mostra. */
  protected readonly abertas = signal<Record<string, boolean>>({});

  /** Acertos e total de perguntas de múltipla escolha do tema escolhido. */
  protected readonly placar = computed(() => {
    const tema = this.tema();
    const multiplas = tema.perguntas
      .map((p, i) => ({ p, i }))
      .filter((x): x is { p: PerguntaMultipla; i: number } => x.p.tipo === 'multipla');
    const respondidas = multiplas.filter(({ i }) => this.chave(i) in this.escolhas());
    const acertos = respondidas.filter(({ p, i }) => this.escolhas()[this.chave(i)] === p.correta);
    return { acertos: acertos.length, respondidas: respondidas.length, total: multiplas.length };
  });

  escolherTema(id: string): void {
    this.temaId.set(id);
  }

  responder(indice: number, opcao: number): void {
    const chave = this.chave(indice);
    if (chave in this.escolhas()) return; // vale a primeira resposta
    this.escolhas.update((e) => ({ ...e, [chave]: opcao }));
  }

  alternarResposta(indice: number): void {
    const chave = this.chave(indice);
    this.abertas.update((a) => ({ ...a, [chave]: !a[chave] }));
  }

  recomecar(): void {
    const prefixo = this.temaId() + ':';
    const semTema = <T>(registro: Record<string, T>) =>
      Object.fromEntries(Object.entries(registro).filter(([chave]) => !chave.startsWith(prefixo)));
    this.escolhas.update(semTema);
    this.abertas.update(semTema);
  }

  protected escolha(indice: number): number | undefined {
    return this.escolhas()[this.chave(indice)];
  }

  protected respostaVisivel(indice: number): boolean {
    return !!this.abertas()[this.chave(indice)];
  }

  protected comoMultipla(p: Pergunta): PerguntaMultipla {
    return p as PerguntaMultipla;
  }

  private chave(indice: number): string {
    return `${this.temaId()}:${indice}`;
  }
}
