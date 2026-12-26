import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { mesAtual } from './formatacao';
import { PaginaConsumo } from './pagina-consumo';
import { EventsResponse, Summary } from './types';

const RESUMO: Summary = {
  developer_id: 'dev-123',
  month: '2026-12',
  total_cost_usd: 182.4,
  total_events: 57,
  by_tool: {
    devin: { quantity: 40.5, cost_usd: 91.12, events: 12 },
    copilot: { quantity: 830, cost_usd: 33.2, events: 30 },
    bedrock: { quantity: 152000, cost_usd: 58.08, events: 15 },
  },
  last_activity: '2026-12-15T10:30:00Z',
};

const EVENTOS: EventsResponse = {
  items: [
    { event_id: 'a', tool: 'devin', quantity: 2, cost_usd: 4.5, timestamp: '2026-12-15T10:30:00Z' },
    { event_id: 'b', tool: 'copilot', quantity: 15, cost_usd: 0.6, timestamp: '2026-12-15T09:12:00Z' },
  ],
};

const texto = (el: Element | null) => (el?.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

describe('PaginaConsumo', () => {
  let fixture: ComponentFixture<PaginaConsumo>;
  let tela: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PaginaConsumo],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaConsumo);
    tela = fixture.nativeElement;
    fixture.detectChanges();
  });

  /** Responde às duas chamadas que a tela faz ao consultar. */
  function responder(resumo: Summary | null, eventos: EventsResponse, status = 200): void {
    const reqResumo = http.expectOne((r) => r.url.endsWith('/summary'));
    const reqEventos = http.expectOne((r) => r.url.endsWith('/events'));
    if (status === 200) {
      reqResumo.flush(resumo);
      reqEventos.flush(eventos);
    } else {
      reqResumo.flush({ message: 'erro' }, { status, statusText: 'Erro' });
    }
    fixture.detectChanges();
  }

  it('consulta dev-123 no mês atual assim que abre, mostrando o carregando', () => {
    expect(tela.querySelector('[aria-busy="true"]')).not.toBeNull();

    const req = http.expectOne((r) => r.url.endsWith('/summary'));
    expect(req.request.url).toBe('http://localhost:8080/developers/dev-123/summary');
    expect(req.request.params.get('month')).toBe(mesAtual());
  });

  it('mostra cards, tabela por ferramenta e eventos quando há dados', () => {
    responder(RESUMO, EVENTOS);

    const cards = tela.querySelectorAll('.resumo-valor');
    expect(texto(cards[0])).toBe('US$ 182,40');
    expect(texto(cards[1])).toBe('57');
    expect(texto(cards[2])).toContain('dez');

    const ferramentas = Array.from(tela.querySelectorAll('app-tabela-ferramentas tbody tr')).map((tr) =>
      texto(tr.querySelector('td')),
    );
    expect(ferramentas).toEqual(['Devin', 'Bedrock', 'Copilot']); // do maior custo para o menor

    expect(tela.querySelectorAll('app-lista-eventos tbody tr').length).toBe(2);
    expect(texto(tela.querySelector('app-lista-eventos tbody tr'))).toContain('2 ACUs');
  });

  it('mostra o estado vazio quando o mês não tem eventos', () => {
    responder({ ...RESUMO, total_events: 0, total_cost_usd: 0, by_tool: {}, last_activity: null }, { items: [] });

    expect(texto(tela.querySelector('.estado-titulo'))).toContain('Nenhum evento de dev-123');
    expect(tela.querySelector('app-cards-resumo')).toBeNull();
  });

  it('trata 404 (developer sem dados) como vazio, não como erro', () => {
    responder(null, EVENTOS, 404);

    expect(tela.querySelector('.estado-erro')).toBeNull();
    expect(texto(tela.querySelector('.estado-titulo'))).toContain('Nenhum evento');
  });

  it('mostra o erro e consulta de novo ao clicar em Tentar novamente', () => {
    responder(null, EVENTOS, 500);

    const erro = tela.querySelector('.estado-erro');
    expect(texto(erro)).toContain('Erro interno');

    erro!.querySelector('button')!.click();
    fixture.detectChanges();
    expect(tela.querySelector('[aria-busy="true"]')).not.toBeNull();
    responder(RESUMO, EVENTOS);
    expect(tela.querySelector('app-cards-resumo')).not.toBeNull();
  });

  it('consulta o developer e o mês digitados', () => {
    responder(RESUMO, EVENTOS);

    const [campoDev, campoMes] = Array.from(tela.querySelectorAll('input'));
    campoDev.value = '  dev-456 ';
    campoDev.dispatchEvent(new Event('input'));
    campoMes.value = '2026-11';
    campoMes.dispatchEvent(new Event('input'));
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));

    const req = http.expectOne((r) => r.url.endsWith('/summary'));
    expect(req.request.url).toBe('http://localhost:8080/developers/dev-456/summary');
    expect(req.request.params.get('month')).toBe('2026-11');
  });

  it('troca o campo de texto por um select com os programadores do GET /developers', () => {
    responder(RESUMO, EVENTOS);
    http.expectOne('http://localhost:8080/developers').flush({
      items: [
        { developer_id: 'dev-456', name: 'Evellyn Cristina' },
        { developer_id: 'dev-123', name: 'Kaique de Lima' },
      ],
    });
    fixture.detectChanges();

    const select = tela.querySelector<HTMLSelectElement>('select[name="developer_id"]')!;
    expect(Array.from(select.options).map((o) => texto(o))).toEqual([
      'Evellyn Cristina (dev-456)',
      'Kaique de Lima (dev-123)',
    ]);
    expect(select.value).toBe('dev-123'); // continua em quem já estava na tela

    select.value = 'dev-456';
    select.dispatchEvent(new Event('change'));
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.url.endsWith('/summary'));
    expect(req.request.url).toBe('http://localhost:8080/developers/dev-456/summary');
  });

  it('passa para o primeiro da lista quando dev-123 não está cadastrado', () => {
    responder(RESUMO, EVENTOS);
    http.expectOne('http://localhost:8080/developers').flush({ items: [{ developer_id: 'dev-012', name: 'Mariana Elisa' }] });
    fixture.detectChanges();

    const req = http.expectOne((r) => r.url.endsWith('/summary'));
    expect(req.request.url).toBe('http://localhost:8080/developers/dev-012/summary');
  });

  it('volta para o campo de texto se a lista não carregar', () => {
    responder(RESUMO, EVENTOS);
    http.expectOne('http://localhost:8080/developers').flush(null, { status: 0, statusText: 'Erro' });
    fixture.detectChanges();

    expect(tela.querySelector('select[name="developer_id"]')).toBeNull();
    expect(tela.querySelector('input[name="developer_id"]')).not.toBeNull();
  });

  it('mostra "Carregar mais" quando vem next_token e junta a próxima página na lista', () => {
    responder(RESUMO, { ...EVENTOS, next_token: 'pagina-2' });

    const botao = () => tela.querySelector<HTMLButtonElement>('.botao-mais');
    expect(texto(botao())).toBe('Carregar mais');
    botao()!.click();
    fixture.detectChanges();
    expect(texto(botao())).toBe('Carregando…');

    const req = http.expectOne((r) => r.url.endsWith('/events') && r.params.get('next_token') === 'pagina-2');
    expect(req.request.url).toBe('http://localhost:8080/developers/dev-123/events');
    req.flush({ items: [{ event_id: 'c', tool: 'bedrock', quantity: 900, cost_usd: 0.3, timestamp: '2026-12-01T08:00:00Z' }] });
    fixture.detectChanges();

    expect(tela.querySelectorAll('app-lista-eventos tbody tr').length).toBe(3);
    expect(botao()).toBeNull(); // a última página não tem next_token
  });

  it('não mostra "Carregar mais" sem next_token', () => {
    responder(RESUMO, EVENTOS);
    expect(tela.querySelector('.botao-mais')).toBeNull();
  });
});
