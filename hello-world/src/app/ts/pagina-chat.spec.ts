import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { API_URL } from './consumo.service';
import { PaginaChat } from './pagina-chat';
import { UsageEvent } from './tipos';

describe('PaginaChat', () => {
  let fixture: ComponentFixture<PaginaChat>;
  let tela: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaginaChat],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(PaginaChat);
    tela = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function digitar(texto: string): void {
    const caixa = tela.querySelector('textarea')!;
    caixa.value = texto;
    caixa.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function digitarDeveloper(texto: string): void {
    const campo = tela.querySelector<HTMLInputElement>('.developer-campo input')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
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

  /** Espera a resposta simulada e devolve o POST /events que ela gerou, respondendo 201. */
  function responderPost(): UsageEvent {
    tick(2000);
    const pedido = http.expectOne(`${API_URL}/events`);
    expect(pedido.request.method).toBe('POST');
    pedido.flush(pedido.request.body, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    return pedido.request.body;
  }

  it('começa vazia, convidando a conversar com a IA escolhida', () => {
    expect(tela.querySelector('.vazio-titulo')?.textContent).toContain('Converse com GPT');
    expect(tela.querySelector('.gasto-legenda')?.textContent).toContain('Nenhuma resposta ainda');
    expect(tela.querySelector('.developer-proximo')?.textContent).toContain('dev-123');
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

  it('grava a resposta na API com POST /events no formato do case', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1); // força sucesso

    digitar('  Olá  ');
    enviar();
    expect(tela.querySelector('.msg-usuario')?.textContent).toBe('Olá');
    expect(tela.querySelector('textarea')!.value).toBe('');

    const evento = responderPost();

    expect(evento.developer_id).toBe('dev-123');
    expect(evento.tool).toBe('copilot'); // GPT é gravado como copilot
    expect(evento.quantity).toBeGreaterThan(0);
    expect(evento.event_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(evento.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);

    expect(tela.querySelector('.msg-ia .msg-consumo')?.textContent).toContain('requisiç');
    expect(tela.querySelector('.msg-registro')?.textContent).toContain('Gravado na API para dev-123 como copilot');
    expect(tela.querySelectorAll('.fita-trecho').length).toBe(1);
  }));

  it('sem developer digitado, reveza entre dev-123, dev-456 e dev-789', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);
    const usados: string[] = [];

    for (let i = 0; i < 4; i++) {
      digitar(`prompt ${i}`);
      enviar();
      usados.push(responderPost().developer_id ?? '');
    }

    expect(usados).toEqual(['dev-123', 'dev-456', 'dev-789', 'dev-123']);
  }));

  it('usa o developer digitado em todos os envios', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);
    digitarDeveloper('  dev-999  ');
    expect(tela.querySelector('.developer-proximo')?.textContent).toContain('dev-999');

    digitar('primeiro');
    enviar();
    const primeiro = responderPost();
    digitar('segundo');
    enviar();
    const segundo = responderPost();

    expect([primeiro.developer_id, segundo.developer_id]).toEqual(['dev-999', 'dev-999']);
  }));

  it('mostra quando a API recusa ou está fora do ar, sem perder a resposta', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);

    digitar('Olá');
    enviar();
    tick(2000);
    http.expectOne(`${API_URL}/events`).error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();

    expect(tela.querySelector('.msg-ia .msg-texto')).not.toBeNull();
    expect(tela.querySelector('.msg-registro-erro')?.textContent).toContain('Não foi possível falar com a API');
  }));

  it('mostra o erro com o botão de reenviar quando a IA falha, sem gravar na API', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.95); // força erro

    digitar('Olá');
    enviar();
    tick(2000);
    fixture.detectChanges();

    http.expectNone(`${API_URL}/events`);
    expect(tela.querySelector('.msg-erro')?.textContent).toContain('falha simulada');
    expect(tela.querySelector('.msg-erro button')?.textContent).toContain('Reenviar prompt');
    expect(tela.querySelectorAll('.fita-trecho').length).toBe(0);
  }));

  it('dá a cada trecho da fita a sua parte do total, somando 1', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);

    digitar('primeiro');
    enviar();
    responderPost();
    clicarOpcao('Devin');
    digitar('segundo');
    enviar();
    responderPost();

    const pesos = Array.from(tela.querySelectorAll<HTMLElement>('.fita-trecho')).map((t) =>
      Number(t.style.getPropertyValue('--peso')),
    );
    expect(pesos.length).toBe(2);
    expect(pesos[0] + pesos[1]).toBeCloseTo(1);
    expect(pesos[1]).toBeGreaterThan(pesos[0]); // Devin custa bem mais que GPT
  }));
});
