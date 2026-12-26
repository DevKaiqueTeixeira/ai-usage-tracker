import { TestBed } from '@angular/core/testing';

import { PaginaTabela } from './pagina-tabela';

describe('PaginaTabela', () => {
  it('mostra o dynamodb-admin num iframe e um link para abrir em outra aba', () => {
    const fixture = TestBed.createComponent(PaginaTabela);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;

    expect(tela.querySelector('iframe')?.getAttribute('src')).toBe('http://localhost:8001');
    expect(tela.querySelector('a')?.getAttribute('href')).toBe('http://localhost:8001');
  });
});
