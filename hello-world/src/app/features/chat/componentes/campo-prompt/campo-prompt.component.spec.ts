import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CampoPromptComponent } from './campo-prompt.component';

describe('CampoPromptComponent', () => {
  let fixture: ComponentFixture<CampoPromptComponent>;
  let enviados: string[];

  beforeEach(() => {
    fixture = TestBed.createComponent(CampoPromptComponent);
    enviados = [];
    fixture.componentInstance.enviar.subscribe((texto) => enviados.push(texto));
    fixture.detectChanges();
  });

  function digitar(texto: string): void {
    const campo: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function enviarFormulario(): void {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('envia o texto sem espaços nas pontas e limpa o campo', () => {
    digitar('  olá IA  ');
    enviarFormulario();

    expect(enviados).toEqual(['olá IA']);
    expect(fixture.componentInstance.texto()).toBe('');
  });

  it('não envia texto vazio', () => {
    digitar('   ');
    enviarFormulario();

    expect(enviados).toEqual([]);
  });

  it('não envia enquanto outro envio está em andamento', () => {
    fixture.componentRef.setInput('enviando', true);
    digitar('olá');
    enviarFormulario();

    expect(enviados).toEqual([]);
  });
});
