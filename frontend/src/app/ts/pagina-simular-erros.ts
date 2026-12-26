import { Component, inject, signal } from '@angular/core';

import { CENARIOS_DE_ERRO, CenarioErro } from './erros';
import { ResultadoSimulacao, SimuladorErrosService } from './services/simulador-erros.service';

/**
 * Tela Simular erros: cada botão manda uma requisição errada de propósito e mostra
 * o status HTTP, o código da API, a mensagem que a tela exibe e o JSON cru da resposta.
 * Os cenários ficam em erros/cenarios.ts; a tradução das mensagens, em erros/codigos.ts.
 * Visual: html/pagina-simular-erros.html | Estilos: css/erros.css
 */
@Component({
  selector: 'app-pagina-simular-erros',
  templateUrl: '../html/pagina-simular-erros.html',
})
export class PaginaSimularErros {
  private readonly simulador = inject(SimuladorErrosService);

  protected readonly cenarios = CENARIOS_DE_ERRO;
  /** Resultado de cada cenário já simulado, pelo id. */
  protected readonly resultados = signal<Record<string, ResultadoSimulacao>>({});
  /** Cenários esperando a resposta. */
  protected readonly enviando = signal<Record<string, boolean>>({});

  simular(cenario: CenarioErro): void {
    this.enviando.update((e) => ({ ...e, [cenario.id]: true }));
    this.simulador.simular(cenario).subscribe((resultado) => {
      this.resultados.update((r) => ({ ...r, [cenario.id]: resultado }));
      this.enviando.update((e) => ({ ...e, [cenario.id]: false }));
    });
  }

  simularTodos(): void {
    this.cenarios.forEach((c) => this.simular(c));
  }

  protected corpoEnviado(cenario: CenarioErro): string | null {
    if (cenario.resumoCorpo) return cenario.resumoCorpo;
    if (cenario.corpo === undefined) return null;
    return typeof cenario.corpo === 'string' ? cenario.corpo : JSON.stringify(cenario.corpo, null, 2);
  }

  protected json(valor: unknown): string {
    if (valor === null || valor === undefined || valor === '') return '(sem corpo: a API não respondeu)';
    return typeof valor === 'string' ? valor : JSON.stringify(valor, null, 2);
  }
}
