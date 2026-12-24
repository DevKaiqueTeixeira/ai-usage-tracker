import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { PaginaChat } from './pagina-chat';

describe('PaginaChat', () => {
  let fixture: ComponentFixture<PaginaChat>;
  let tela: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PaginaChat] }).compileComponents();
    fixture = TestBed.createComponent(PaginaChat);
    tela = fixture.nativeElement;
    fixture.detectChanges();
  });

  function digitar(texto: string): void {
    const caixa = tela.querySelector('textarea')!;
    caixa.value = texto;
    caixa.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function enviar(): void {
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function clicarOpcao(nome: string): void {
    const botao = Array.from(tela.querySelectorAll<HTMLButtonElement>('.opcao')).find(
      (b) => b.textContent?.trim() === nome,
    )!;
    botao.click();
    fixture.detectChanges();
  }

  it('começa vazia, convidando a conversar com a IA escolhida', () => {
    expect(tela.querySelector('.vazio-titulo')?.textContent).toContain('Converse com GPT');
    expect(tela.querySelector('.gasto-legenda')?.textContent).toContain('Nenhuma resposta ainda');
  });

  it('troca a IA e o nível ao clicar nas opções', () => {
    clicarOpcao('Devin');
    clicarOpcao('Alto');

    expect(tela.querySelector('.vazio-titulo')?.textContent).toContain('Converse com Devin');
    expect(tela.querySelector('.dica')?.textContent).toContain('Devin cobra em ACUs');
    expect(tela.querySelector('.dica')?.textContent).toContain('dobro');
  });

  it('não envia texto vazio', () => {
    digitar('   ');
    enviar();

    expect(tela.querySelectorAll('.msg-usuario').length).toBe(0);
  });

  it('envia o prompt, mostra a resposta com o consumo e atualiza a fita', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1); // força sucesso

    digitar('  Olá  ');
    enviar();
    expect(tela.querySelector('.msg-usuario')?.textContent).toBe('Olá');
    expect(tela.querySelector('textarea')!.value).toBe('');

    tick(2000);
    fixture.detectChanges();

    expect(tela.querySelector('.msg-ia .msg-consumo')?.textContent).toContain('tokens');
    expect(tela.querySelectorAll('.fita-trecho').length).toBe(1);
  }));

  it('mostra o erro com o botão de reenviar quando a IA falha', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.95); // força erro

    digitar('Olá');
    enviar();
    tick(2000);
    fixture.detectChanges();

    expect(tela.querySelector('.msg-erro')?.textContent).toContain('falha simulada');
    expect(tela.querySelector('.msg-erro button')?.textContent).toContain('Reenviar prompt');
    expect(tela.querySelectorAll('.fita-trecho').length).toBe(0);
  }));

  it('dá a cada trecho da fita a sua parte do total, somando 1', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);

    digitar('primeiro');
    enviar();
    tick(2000);
    fixture.detectChanges(); // libera os botões, que ficam desabilitados durante o envio
    clicarOpcao('Devin');
    digitar('segundo');
    enviar();
    tick(2000);
    fixture.detectChanges();

    const pesos = Array.from(tela.querySelectorAll<HTMLElement>('.fita-trecho')).map((t) =>
      Number(t.style.getPropertyValue('--peso')),
    );
    expect(pesos.length).toBe(2);
    expect(pesos[0] + pesos[1]).toBeCloseTo(1);
    expect(pesos[1]).toBeGreaterThan(pesos[0]); // Devin custa bem mais que GPT
  }));
});
