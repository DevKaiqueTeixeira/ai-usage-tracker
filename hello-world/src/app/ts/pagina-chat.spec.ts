import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { API_URL } from './consumo.service';
import { PaginaChat } from './pagina-chat';
import { NovoRegistroLog, Programador, UsageEvent } from './tipos';

const PROGRAMADORES: Programador[] = [
  { developer_id: 'dev-456', name: 'Evellyn Cristina' },
  { developer_id: 'dev-123', name: 'Kaique de Lima' },
];

describe('PaginaChat', () => {
  let fixture: ComponentFixture<PaginaChat>;
  let tela: HTMLElement;
  let http: HttpTestingController;

  /** Cria a tela e responde o GET /developers com a lista informada. */
  function abrir(programadores: Programador[] = PROGRAMADORES): void {
    fixture = TestBed.createComponent(PaginaChat);
    tela = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API_URL}/developers`).flush({ items: programadores });
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaginaChat],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function digitar(texto: string): void {
    const caixa = tela.querySelector('textarea')!;
    caixa.value = texto;
    caixa.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function escolherProgramador(id: string): void {
    const select = tela.querySelector<HTMLSelectElement>('.developer-campo select')!;
    select.value = id;
    select.dispatchEvent(new Event('change'));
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

  /** Espera a resposta simulada, responde o POST /events e o POST /logs, e devolve os dois corpos. */
  function responderGravacoes(): { evento: UsageEvent; log: NovoRegistroLog } {
    tick(2000);
    const pedidoEvento = http.expectOne(`${API_URL}/events`);
    pedidoEvento.flush(pedidoEvento.request.body, { status: 201, statusText: 'Created' });
    const pedidoLog = http.expectOne(`${API_URL}/logs`);
    pedidoLog.flush({}, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    return { evento: pedidoEvento.request.body, log: pedidoLog.request.body };
  }

  it('lista os programadores no select e começa pelo primeiro', () => {
    abrir();

    const opcoes = Array.from(tela.querySelectorAll('.developer-campo option')).map((o) => o.textContent?.trim());
    expect(opcoes).toEqual(['Evellyn Cristina (dev-456)', 'Kaique de Lima (dev-123)']);
    expect(tela.querySelector<HTMLSelectElement>('.developer-campo select')!.value).toBe('dev-456');
    expect(tela.querySelector('.vazio-titulo')?.textContent).toContain('Converse com GPT');
  });

  it('troca a IA e o nível ao clicar nas opções', () => {
    abrir();
    clicarOpcao('Devin');
    clicarOpcao('Alto');

    expect(tela.querySelector('.vazio-titulo')?.textContent).toContain('Converse com Devin');
    expect(tela.querySelector('.dica')?.textContent).toContain('Devin cobra em ACUs');
    expect(tela.querySelector('.dica')?.textContent).toContain('dobro');
  });

  it('não envia texto vazio', () => {
    abrir();
    digitar('   ');
    enviar();

    expect(tela.querySelectorAll('.msg-usuario').length).toBe(0);
  });

  it('sem ninguém cadastrado, avisa e não deixa enviar', () => {
    abrir([]);
    digitar('Olá');

    expect(tela.querySelector('.developer-aviso')?.textContent).toContain('Ninguém cadastrado');
    expect(tela.querySelector<HTMLButtonElement>('.caixa-enviar')!.disabled).toBeTrue();
  });

  it('grava o evento e o log para o programador escolhido', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1); // força sucesso
    abrir();
    escolherProgramador('dev-123');

    digitar('  Olá  ');
    enviar();
    expect(tela.querySelector('.msg-usuario')?.textContent).toBe('Olá');
    expect(tela.querySelector('textarea')!.value).toBe('');

    const { evento, log } = responderGravacoes();

    expect(evento.developer_id).toBe('dev-123');
    expect(evento.tool).toBe('copilot'); // GPT é gravado como copilot
    expect(evento.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);

    expect(log).toEqual(
      jasmine.objectContaining({
        developer_id: 'dev-123',
        ai: 'GPT',
        level: 'medio',
        prompt: 'Olá',
        status: 'success',
        tool: 'copilot',
        event_id: evento.event_id,
      }),
    );
    expect(log.cost_usd).toBe(evento.cost_usd);

    expect(tela.querySelector('.msg-registro')?.textContent).toContain('Gravado na API para Kaique de Lima como copilot');
    expect(tela.querySelectorAll('.fita-trecho').length).toBe(1);
  }));

  it('quando a IA falha, grava só o log, sem evento e sem custo', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.95); // força erro
    abrir();

    digitar('Olá');
    enviar();
    tick(2000);
    const pedidoLog = http.expectOne(`${API_URL}/logs`);
    pedidoLog.flush({}, { status: 201, statusText: 'Created' });
    fixture.detectChanges();

    http.expectNone(`${API_URL}/events`);
    expect(pedidoLog.request.body).toEqual(
      jasmine.objectContaining({ developer_id: 'dev-456', status: 'error', cost_usd: 0 }),
    );
    expect(tela.querySelector('.msg-erro')?.textContent).toContain('falha simulada');
    expect(tela.querySelector('.msg-erro button')?.textContent).toContain('Reenviar prompt');
  }));

  it('mostra quando a API está fora do ar, sem perder a resposta', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);
    abrir();

    digitar('Olá');
    enviar();
    tick(2000);
    http.expectOne(`${API_URL}/events`).error(new ProgressEvent('error'), { status: 0 });
    http.expectOne(`${API_URL}/logs`).error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();

    expect(tela.querySelector('.msg-ia .msg-texto')).not.toBeNull();
    expect(tela.querySelector('.msg-registro-erro')?.textContent).toContain('Não foi possível falar com a API');
  }));

  it('avisa quando o evento foi gravado, mas o log não', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);
    abrir();

    digitar('Olá');
    enviar();
    tick(2000);
    const pedidoEvento = http.expectOne(`${API_URL}/events`);
    pedidoEvento.flush(pedidoEvento.request.body, { status: 201, statusText: 'Created' });
    http.expectOne(`${API_URL}/logs`).flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();

    expect(tela.querySelector('.msg-registro-erro')?.textContent).toContain('o log da mensagem não foi salvo');
  }));

  it('dá a cada trecho da fita a sua parte do total, somando 1', fakeAsync(() => {
    spyOn(Math, 'random').and.returnValue(0.1);
    abrir();

    digitar('primeiro');
    enviar();
    responderGravacoes();
    clicarOpcao('Devin');
    digitar('segundo');
    enviar();
    responderGravacoes();

    const pesos = Array.from(tela.querySelectorAll<HTMLElement>('.fita-trecho')).map((t) =>
      Number(t.style.getPropertyValue('--peso')),
    );
    expect(pesos.length).toBe(2);
    expect(pesos[0] + pesos[1]).toBeCloseTo(1);
    expect(pesos[1]).toBeGreaterThan(pesos[0]); // Devin custa bem mais que GPT
  }));
});
