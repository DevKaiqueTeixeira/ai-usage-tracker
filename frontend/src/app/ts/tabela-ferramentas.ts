import { Component, computed, input } from '@angular/core';

import { FERRAMENTAS } from './dados';
import { formatarDolar, formatarQuantidade } from './formatacao';
import { Summary, Tool, ToolSummary } from './types';

export interface LinhaFerramenta extends ToolSummary {
  tool: Tool;
  nome: string;
  /** Parte do custo total do mês, de 0 a 1. */
  parte: number;
}

/** Tabela com o consumo do mês por ferramenta, da que mais custou para a que menos custou. */
@Component({
  selector: 'app-tabela-ferramentas',
  templateUrl: '../html/tabela-ferramentas.html',
})
export class TabelaFerramentas {
  readonly resumo = input.required<Summary>();

  protected readonly linhas = computed<LinhaFerramenta[]>(() => {
    const { by_tool, total_cost_usd } = this.resumo();
    return (Object.entries(by_tool) as [Tool, ToolSummary][])
      .map(([tool, totais]) => ({
        ...totais,
        tool,
        nome: FERRAMENTAS[tool]?.nome ?? tool,
        parte: total_cost_usd > 0 ? totais.cost_usd / total_cost_usd : 0,
      }))
      .sort((a, b) => b.cost_usd - a.cost_usd);
  });

  protected readonly formatarDolar = formatarDolar;

  protected consumo(linha: LinhaFerramenta): string {
    const unidade = FERRAMENTAS[linha.tool]?.unidade;
    return unidade ? formatarQuantidade(linha.quantity, unidade) : String(linha.quantity);
  }

  protected porcentagem(parte: number): string {
    return `${Math.round(parte * 100)}%`;
  }
}
