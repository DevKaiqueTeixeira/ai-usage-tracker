import { Component, signal } from '@angular/core';

import { GRUPOS_DE_COMANDOS } from './comandos';

/**
 * Tela Comandos Makefile: os atalhos do Makefile da raiz, com o que cada um roda por baixo
 * e um botão para copiar. O navegador não roda comandos: copie e cole no terminal.
 * Dados: ts/comandos.ts  |  Visual: html/pagina-comandos.html  |  Estilos: css/comandos.css
 */
@Component({
  selector: 'app-pagina-comandos',
  templateUrl: '../html/pagina-comandos.html',
})
export class PaginaComandos {
  protected readonly grupos = GRUPOS_DE_COMANDOS;
  /** Qual comando acabou de ser copiado (mostra "Copiado" por 2 s). */
  protected readonly copiado = signal('');

  protected async copiar(texto: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      this.copiado.set(texto);
      setTimeout(() => this.copiado.update((atual) => (atual === texto ? '' : atual)), 2000);
    } catch {
      this.copiado.set('');
    }
  }
}
