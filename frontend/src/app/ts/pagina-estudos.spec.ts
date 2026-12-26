import { TestBed } from '@angular/core/testing';

import { TEMAS } from './estudos/temas';
import { PaginaEstudos } from './pagina-estudos';

describe('PaginaEstudos', () => {
  function abrir() {
    const fixture = TestBed.createComponent(PaginaEstudos);
    fixture.detectChanges();
    return fixture;
  }

  it('lista todos os temas e abre o primeiro', () => {
    const tela: HTMLElement = abrir().nativeElement;

    expect(tela.querySelectorAll('.estudos-tema').length).toBe(TEMAS.length);
    expect(tela.querySelector('.estudos-titulo')?.textContent).toBe(TEMAS[0].titulo);
  });

  it('todas as perguntas de múltipla escolha apontam para uma opção que existe', () => {
    for (const tema of TEMAS) {
      for (const p of tema.perguntas) {
        if (p.tipo === 'multipla') expect(p.opcoes[p.correta]).withContext(`${tema.id}: ${p.pergunta}`).toBeDefined();
      }
    }
  });

  it('troca de tema, mostra se acertou e conta no placar', () => {
    const fixture = abrir();
    const tela: HTMLElement = fixture.nativeElement;
    const indice = TEMAS.findIndex((t) => t.id === 'api-http');
    const pergunta = TEMAS[indice].perguntas[0];
    if (pergunta.tipo !== 'multipla') throw new Error('a primeira pergunta de api-http deveria ser de múltipla escolha');

    (tela.querySelectorAll('.estudos-tema')[indice] as HTMLButtonElement).click();
    fixture.detectChanges();
    (tela.querySelectorAll('.pergunta')[0].querySelectorAll('.pergunta-opcao')[pergunta.correta] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(tela.querySelector('.estudos-titulo')?.textContent).toBe('API REST e status HTTP');
    expect(tela.querySelector('.pergunta-explicacao')?.textContent).toContain('Certo!');
    expect(tela.querySelector('.estudos-placar')?.textContent).toContain('1 de');
  });

  it('mostra a resposta modelo de uma pergunta aberta', () => {
    const fixture = abrir();
    const tela: HTMLElement = fixture.nativeElement;
    const indice = TEMAS[0].perguntas.findIndex((p) => p.tipo === 'aberta');

    (tela.querySelectorAll('.pergunta')[indice].querySelector('.botao') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(tela.querySelector('.pergunta-modelo')).not.toBeNull();
  });
});
