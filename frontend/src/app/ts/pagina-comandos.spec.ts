import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';

import { GRUPOS_DE_COMANDOS } from './comandos';
import { PaginaComandos } from './pagina-comandos';

describe('PaginaComandos', () => {
  let fixture: ComponentFixture<PaginaComandos>;
  let tela: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PaginaComandos] }).compileComponents();
    fixture = TestBed.createComponent(PaginaComandos);
    tela = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('mostra cada grupo e cada comando do Makefile', () => {
    const total = GRUPOS_DE_COMANDOS.reduce((soma, g) => soma + g.comandos.length, 0);
    expect(tela.querySelectorAll('.comandos-grupo').length).toBe(3);
    expect(tela.querySelectorAll('.comando').length).toBe(total);
    expect(tela.textContent).toContain('make evento-invalido');
    expect(tela.textContent).toContain('espera 400');
  });

  it('copia o comando e mostra "Copiado" por 2 segundos', fakeAsync(() => {
    const escrever = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    const botao = tela.querySelector('.comando-copiar') as HTMLButtonElement;

    botao.click();
    flushMicrotasks();
    fixture.detectChanges();
    expect(escrever).toHaveBeenCalledWith('make up');
    expect(botao.textContent?.trim()).toBe('Copiado');

    tick(2000);
    fixture.detectChanges();
    expect(botao.textContent?.trim()).toBe('Copiar');
  }));
});
