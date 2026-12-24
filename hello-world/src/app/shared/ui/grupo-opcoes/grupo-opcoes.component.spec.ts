import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GrupoOpcoesComponent } from './grupo-opcoes.component';

describe('GrupoOpcoesComponent', () => {
  let fixture: ComponentFixture<GrupoOpcoesComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GrupoOpcoesComponent);
    fixture.componentRef.setInput('opcoes', [
      { valor: 'baixo', rotulo: 'Baixo' },
      { valor: 'alto', rotulo: 'Alto' },
    ]);
    fixture.componentRef.setInput('valor', 'baixo');
    fixture.detectChanges();
  });

  function botoes(): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('button'));
  }

  it('marca a opção selecionada', () => {
    expect(botoes().map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  });

  it('troca a seleção e avisa o componente pai ao clicar', () => {
    const emitidos: string[] = [];
    fixture.componentInstance.valor.subscribe((v) => emitidos.push(v));

    botoes()[1].click();
    fixture.detectChanges();

    expect(emitidos).toEqual(['alto']);
    expect(botoes()[1].getAttribute('aria-checked')).toBe('true');
  });
});
