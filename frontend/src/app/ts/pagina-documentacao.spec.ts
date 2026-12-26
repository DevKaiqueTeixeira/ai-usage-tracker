import { TestBed } from '@angular/core/testing';

import { PaginaDocumentacao } from './pagina-documentacao';

describe('PaginaDocumentacao', () => {
  it('mostra o Swagger UI do próprio frontend num iframe e o link para o openapi.yaml da API', () => {
    const fixture = TestBed.createComponent(PaginaDocumentacao);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;

    expect(tela.querySelector('iframe')?.getAttribute('src')).toBe('/docs/index.html');
    expect(tela.querySelector('a')?.getAttribute('href')).toBe('http://localhost:8080/openapi.yaml');
  });
});
