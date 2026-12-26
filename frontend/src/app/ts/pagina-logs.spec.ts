import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from './endpoints/api';
import { PaginaLogs } from './pagina-logs';
import { RegistroLog } from './types';

function log(dados: Partial<RegistroLog>): RegistroLog {
  return {
    log_id: crypto.randomUUID(),
    developer_id: 'dev-123',
    developer_name: 'Kaique de Lima',
    ai: 'Claude',
    level: 'medio',
    prompt: 'Olá',
    status: 'success',
    tool: 'bedrock',
    quantity: 900,
    unit: 'tokens',
    cost_usd: 0.5,
    timestamp: '2026-12-26T12:00:00.000Z',
    ...dados,
  };
}

describe('PaginaLogs', () => {
  let fixture: ComponentFixture<PaginaLogs>;
  let tela: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaginaLogs],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaLogs);
    tela = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API_URL}/developers`).flush({
      items: [
        { developer_id: 'dev-456', name: 'Evellyn Cristina' },
        { developer_id: 'dev-123', name: 'Kaique de Lima' },
      ],
    });
  });

  afterEach(() => http.verify());

  function responderLogs(items: RegistroLog[], developerId?: string): void {
    const pedido = http.expectOne((req) => req.url === `${API_URL}/logs`);
    expect(pedido.request.params.get('developer_id')).toBe(developerId ?? null);
    pedido.flush({ items });
    fixture.detectChanges();
  }

  it('mostra cada mensagem com o prompt, o resultado, o consumo e o custo', () => {
    responderLogs([
      log({ prompt: 'Explique signals', cost_usd: 0.5 }),
      log({ status: 'error', ai: 'Devin', tool: undefined, unit: undefined, quantity: 0, cost_usd: 0 }),
    ]);

    const linhas = Array.from(tela.querySelectorAll('tbody tr'));
    expect(linhas.length).toBe(2);
    expect(linhas[0].querySelector('.prompt')?.textContent).toContain('Explique signals');
    expect(linhas[0].textContent).toContain('Respondida');
    expect(linhas[0].textContent).toContain('900 tokens');
    expect(linhas[1].textContent).toContain('Falhou');
    expect(linhas[1].textContent).toContain('—');
    expect(tela.querySelector('.logs-totais')?.textContent).toContain('2 mensagens, 1 respondida');
    expect(tela.querySelector('.logs-custo')?.textContent).toContain('0,50');
  });

  it('filtra por programador', () => {
    responderLogs([]);

    const select = tela.querySelector<HTMLSelectElement>('select')!;
    expect(Array.from(select.options).map((o) => o.textContent?.trim())).toEqual([
      'Todos',
      'Evellyn Cristina',
      'Kaique de Lima',
    ]);
    select.value = 'dev-123';
    select.dispatchEvent(new Event('change'));
    responderLogs([log({})], 'dev-123');

    expect(tela.querySelectorAll('tbody tr').length).toBe(1);
  });

  it('mostra o estado vazio e o de erro', () => {
    responderLogs([]);
    expect(tela.querySelector('.estado-titulo')?.textContent).toContain('Nenhuma mensagem ainda');

    tela.querySelector<HTMLButtonElement>('.filtros button')!.click();
    http.expectOne((req) => req.url === `${API_URL}/logs`).error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();
    expect(tela.querySelector('.estado-erro')?.textContent).toContain('Não foi possível carregar os logs');
  });

  it('troca para as requisições da API, que só são buscadas quando a visão é aberta', () => {
    responderLogs([log({})]);

    const abas = tela.querySelectorAll<HTMLButtonElement>('.aba-log');
    expect(abas.length).toBe(2);
    abas[1].click();
    fixture.detectChanges();

    http.expectOne((req) => req.url === `${API_URL}/request-logs`).flush({ items: [] });
    fixture.detectChanges();
    expect(tela.textContent).toContain('Nenhuma requisição registrada ainda');
    expect(abas[1].getAttribute('aria-selected')).toBe('true');
  });
});
