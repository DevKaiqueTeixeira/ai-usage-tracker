import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Dia,
  ORDEM_FERRAMENTAS,
  filtrarPorMes,
  indicadores,
  marcasDoEixo,
  mesesComEventos,
  porDia,
  porFerramenta,
  porPessoa,
  respostasPorIa,
  saudeDaApi,
} from './analise';
import { FERRAMENTAS } from './dados';
import { descreverErroApi } from './erros';
import { formatarDolar, formatarMes, formatarQuantidade } from './formatacao';
import { DadosDaVisao, VisaoDadosService } from './services/visao-dados.service';
import { Tool } from './types';

/** O que a dica (tooltip) de um gráfico mostra, e onde. */
interface Dica {
  /** Em qual gráfico (data-grafico do quadro) a dica aparece. */
  grafico: string;
  titulo: string;
  linhas: { rotulo: string; valor: string; tool?: Tool }[];
  x: number;
  y: number;
}

/**
 * Tela Visão de dados: a saúde dos gastos e da API em gráficos.
 * Indicadores, gasto por dia, custo por ferramenta e por pessoa, saúde da API e taxa de resposta do chat.
 * Os cálculos ficam em ts/analise.ts; os dados vêm de services/visao-dados.service.ts.
 * Visual: html/pagina-dados.html  |  Estilos: css/dados.css
 */
@Component({
  selector: 'app-pagina-dados',
  templateUrl: '../html/pagina-dados.html',
  imports: [NgTemplateOutlet],
})
export class PaginaDados {
  private readonly servico = inject(VisaoDadosService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly ferramentas = ORDEM_FERRAMENTAS;
  protected readonly nomeFerramenta = (tool: Tool) => FERRAMENTAS[tool].nome;
  protected readonly formatarDolar = formatarDolar;
  protected readonly formatarMes = formatarMes;

  protected readonly estado = signal<'carregando' | 'erro' | 'pronto'>('carregando');
  protected readonly mensagemErro = signal('');
  private readonly dados = signal<DadosDaVisao>({ programadores: [], eventos: [], logs: [], requisicoes: [] });
  /** Mês escolhido no filtro; '' = todos os meses. */
  protected readonly mes = signal('');
  protected readonly dica = signal<Dica | null>(null);

  protected readonly meses = computed(() => mesesComEventos(this.dados().eventos));
  private readonly eventos = computed(() => filtrarPorMes(this.dados().eventos, this.mes()));
  protected readonly semEventos = computed(() => this.eventos().length === 0);

  protected readonly kpis = computed(() => indicadores(this.eventos()));
  protected readonly porFerramenta = computed(() => porFerramenta(this.eventos()));
  protected readonly maiorFerramenta = computed(() => Math.max(0, ...this.porFerramenta().map((f) => f.custo)));
  protected readonly pessoas = computed(() => porPessoa(this.eventos(), this.dados().programadores));
  protected readonly maiorPessoa = computed(() => Math.max(0, ...this.pessoas().map((p) => p.total)));

  protected readonly dias = computed(() => porDia(this.eventos()));
  protected readonly marcasDias = computed(() => marcasDoEixo(Math.max(0, ...this.dias().map((d) => d.total))));
  protected readonly topoDias = computed(() => this.marcasDias()[this.marcasDias().length - 1] || 1);
  /** Dias com rótulo no eixo: o primeiro, o do meio e o último. */
  protected readonly diasComRotulo = computed(() => {
    const d = this.dias();
    return new Set([0, Math.floor((d.length - 1) / 2), d.length - 1].map((i) => d[i]?.dia));
  });

  protected readonly saude = computed(() => saudeDaApi(this.dados().requisicoes));
  protected readonly ias = computed(() => respostasPorIa(this.dados().logs));

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.estado.set('carregando');
    this.servico
      .carregar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dados) => {
          this.dados.set(dados);
          if (this.mes() && !mesesComEventos(dados.eventos).includes(this.mes())) this.mes.set('');
          this.estado.set('pronto');
        },
        error: (erro: HttpErrorResponse) => {
          this.mensagemErro.set(descreverErroApi(erro));
          this.estado.set('erro');
        },
      });
  }

  protected porcentagem(parte: number): string {
    return `${Math.round(parte * 100)}%`;
  }

  /** Altura (ou largura) de uma barra em %, em relação ao topo do eixo. */
  protected escala(valor: number, topo: number): string {
    return `${topo > 0 ? (valor / topo) * 100 : 0}%`;
  }

  protected quantidade(tool: Tool, valor: number): string {
    return formatarQuantidade(valor, FERRAMENTAS[tool].unidade);
  }

  /** US$ por unidade: poucos dígitos para ACU e requisição, mais para token. */
  protected custoPorUnidade(tool: Tool, valor: number): string {
    const unidade = { devin: 'ACU', copilot: 'requisição', bedrock: 'mil tokens' }[tool];
    const base = tool === 'bedrock' ? valor * 1000 : valor;
    return `${formatarDolar(base)} por ${unidade}`;
  }

  protected rotuloDia(dia: string): string {
    const [, mes, d] = dia.split('-');
    return `${d}/${mes}`;
  }

  protected mostrarDia(evento: Event, d: Dia): void {
    this.mostrar(evento, `Dia ${this.rotuloDia(d.dia)}`, [
      ...ORDEM_FERRAMENTAS.filter((t) => d.porFerramenta[t] > 0).map((t) => ({
        rotulo: FERRAMENTAS[t].nome,
        valor: formatarDolar(d.porFerramenta[t]),
        tool: t,
      })),
      { rotulo: 'Total', valor: formatarDolar(d.total) },
    ]);
  }

  protected mostrarPessoa(evento: Event, nome: string, valores: Record<Tool, number>, total: number): void {
    this.mostrar(evento, nome, [
      ...ORDEM_FERRAMENTAS.filter((t) => valores[t] > 0).map((t) => ({ rotulo: FERRAMENTAS[t].nome, valor: formatarDolar(valores[t]), tool: t })),
      { rotulo: 'Total', valor: formatarDolar(total) },
    ]);
  }

  /** Posiciona a dica acima da marca, dentro do quadro do gráfico. */
  private mostrar(evento: Event, titulo: string, linhas: Dica['linhas']): void {
    const marca = evento.currentTarget as HTMLElement;
    const quadro = marca.closest('.grafico') as HTMLElement | null;
    if (!quadro) return;
    const m = marca.getBoundingClientRect();
    const q = quadro.getBoundingClientRect();
    this.dica.set({ grafico: quadro.dataset['grafico'] ?? '', titulo, linhas, x: m.left - q.left + m.width / 2, y: m.top - q.top });
  }

  protected esconder(): void {
    this.dica.set(null);
  }
}
