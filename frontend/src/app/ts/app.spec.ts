import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { App } from './app';

describe('App (estrutura)', () => {
  it('mostra o nome do app e o menu lateral com as 9 telas', () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;

    expect(tela.querySelector('.marca')?.textContent).toContain('AI Usage Tracker');
    const links = Array.from(tela.querySelectorAll('nav a')).map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(links).toEqual([
      ['Consumo', '/consumo'],
      ['Visão de dados', '/dados'],
      ['Chat', '/chat'],
      ['Cadastrar programadores', '/programadores'],
      ['Logs', '/logs'],
      ['Tabela', '/tabela'],
      ['Documentação da API', '/documentacao'],
      ['Simular erros', '/simular-erros'],
      ['Comandos Makefile', '/comandos'],
    ]);
  });
});
