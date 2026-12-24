import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';

import { apiSimuladaInterceptor, calcularResumo } from './api-simulada';
import { EVENTOS_SIMULADOS } from './dados-simulados';
import { EventsResponse, Summary } from './tipos';

describe('calcularResumo', () => {
  const eventosDev123 = EVENTOS_SIMULADOS.filter((e) => e.developer_id === 'dev-123');

  it('soma o mês por ferramenta e no total', () => {
    const resumo = calcularResumo(eventosDev123, 'dev-123', '2026-12');

    expect(resumo.total_cost_usd).toBe(62.55);
    expect(resumo.total_events).toBe(7);
    expect(resumo.by_tool).toEqual({
      devin: { quantity: 15, cost_usd: 33.76, events: 2 },
      copilot: { quantity: 145, cost_usd: 5.8, events: 3 },
      bedrock: { quantity: 60500, cost_usd: 22.99, events: 2 },
    });
    expect(resumo.last_activity).toBe('2026-12-22T14:05:00Z');
  });

  it('não mistura eventos de outro mês', () => {
    const resumo = calcularResumo(eventosDev123, 'dev-123', '2026-11');

    expect(resumo.total_events).toBe(3);
    expect(resumo.total_cost_usd).toBe(25.4);
  });

  it('devolve zeros e last_activity nulo num mês sem eventos', () => {
    const resumo = calcularResumo(eventosDev123, 'dev-123', '2026-05');

    expect(resumo).toEqual({
      developer_id: 'dev-123',
      month: '2026-05',
      total_cost_usd: 0,
      total_events: 0,
      by_tool: {},
      last_activity: null,
    });
  });
});

describe('apiSimuladaInterceptor', () => {
  let http: HttpClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([apiSimuladaInterceptor]))],
    });
    http = TestBed.inject(HttpClient);
  });

  function erroDe(url: string): HttpErrorResponse | undefined {
    let erro: HttpErrorResponse | undefined;
    http.get(url).subscribe({ error: (e: HttpErrorResponse) => (erro = e) });
    tick(1000);
    return erro;
  }

  it('responde ao resumo como a API do case', fakeAsync(() => {
    let resumo: Summary | undefined;
    http.get<Summary>('/api/developers/dev-123/summary', { params: { month: '2026-12' } }).subscribe((r) => (resumo = r));
    tick(1000);

    expect(resumo?.total_cost_usd).toBe(62.55);
  }));

  it('devolve os eventos do mais recente para o mais antigo, respeitando o limite', fakeAsync(() => {
    let resposta: EventsResponse | undefined;
    http.get<EventsResponse>('/api/developers/dev-123/events', { params: { limit: 3 } }).subscribe((r) => (resposta = r));
    tick(1000);

    expect(resposta?.items.map((e) => e.timestamp)).toEqual([
      '2026-12-22T14:05:00Z',
      '2026-12-20T09:40:00Z',
      '2026-12-18T16:20:00Z',
    ]);
  }));

  it('responde 404 para developer sem dados', fakeAsync(() => {
    expect(erroDe('/api/developers/ninguem/summary')?.status).toBe(404);
  }));

  it('responde 400 para mês inválido, com o campo do erro', fakeAsync(() => {
    const erro = erroDe('/api/developers/dev-123/summary?month=abc');

    expect(erro?.status).toBe(400);
    expect(erro?.error.errors[0].field).toBe('month');
  }));

  it('responde 400 para limite acima de 100', fakeAsync(() => {
    expect(erroDe('/api/developers/dev-123/events?limit=101')?.status).toBe(400);
  }));

  it('responde 500 para dev-erro, para testar o estado de erro', fakeAsync(() => {
    expect(erroDe('/api/developers/dev-erro/summary')?.status).toBe(500);
  }));
});
