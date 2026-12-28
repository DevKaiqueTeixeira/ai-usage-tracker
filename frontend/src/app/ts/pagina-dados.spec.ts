import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from './endpoints/api';
import { PaginaDados } from './pagina-dados';

/** O formatador de moeda usa espaço sem quebra ("US$\u00a06,10"): troca por espaço comum. */
const texto = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('PaginaDados', () => {
  let fixture: ComponentFixture<PaginaDados>;
  let tela: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaginaDados],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaDados);
    tela = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function responderTudo(): void {
    http.expectOne(`${API_URL}/developers`).flush({
      items: [
        { developer_id: 'dev-123', name: 'Kaique de Lima' },
        { developer_id: 'dev-012', name: 'Mariana Elisa' },
      ],
    });

    // dev-123 tem duas páginas: a tela segue o next_token até o fim
    const p1 = http.expectOne((r) => r.url === `${API_URL}/developers/dev-123/events` && !r.params.has('next_token'));
    expect(p1.request.params.get('limit')).toBe('100');
    p1.flush({
      items: [{ event_id: 'a', tool: 'devin', quantity: 2, cost_usd: 4.5, timestamp: '2026-12-10T10:00:00Z' }],
      next_token: 'pagina-2',
    });
    http.expectOne((r) => r.url === `${API_URL}/developers/dev-123/events` && r.params.get('next_token') === 'pagina-2').flush({
      items: [{ event_id: 'b', tool: 'copilot', quantity: 40, cost_usd: 1.6, timestamp: '2026-11-20T10:00:00Z' }],
    });
    // sem eventos, a API responde 404: entra como lista vazia
    http.expectOne((r) => r.url === `${API_URL}/developers/dev-012/events`).flush(
      { code: 'NO_DATA', message: 'developer sem dados' },
      { status: 404, statusText: 'Not Found' },
    );

    http.expectOne((r) => r.url === `${API_URL}/logs`).flush({
      items: [
        { log_id: '1', ai: 'GPT', status: 'success' },
        { log_id: '2', ai: 'GPT', status: 'error' },
      ],
    });
    http.expectOne((r) => r.url === `${API_URL}/request-logs`).flush({
      items: [
        { id: '1', status: 201, duration_ms: 10, method: 'POST', path: '/events', origin: 'curl', timestamp: '' },
        { id: '2', status: 400, duration_ms: 5, method: 'POST', path: '/events', origin: 'curl', timestamp: '', code: 'VALIDATION_ERROR' },
      ],
    });
    fixture.detectChanges();
  }

  it('junta os eventos de todas as páginas e mostra os indicadores', () => {
    responderTudo();

    const kpis = [...tela.querySelectorAll('.kpis .kpi-valor')].map((k) => texto(k));
    expect(kpis.slice(0, 4)).toEqual(['US$ 6,10', '2', 'US$ 3,05', '1']);
    expect(tela.querySelector('#titulo-pessoas')?.parentElement?.textContent).toContain('Kaique de Lima');
    expect(tela.querySelectorAll('.coluna-dia').length).toBeGreaterThan(20); // de 20/11 a 10/12, com os dias zerados
  });

  it('filtra pelo mês', () => {
    responderTudo();

    const filtro = tela.querySelector('select') as HTMLSelectElement;
    filtro.value = '2026-12';
    filtro.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(texto(tela.querySelector('.kpi-destaque .kpi-valor'))).toBe('US$ 4,50');
  });

  it('mostra a saúde da API e a taxa de resposta do chat', () => {
    responderTudo();

    const saude = tela.querySelector('#titulo-saude')?.parentElement?.textContent ?? '';
    expect(saude).toContain('50%');
    expect(saude).toContain('VALIDATION_ERROR');
    expect(tela.querySelector('#titulo-ias')?.parentElement?.textContent).toContain('1 de 2');
  });

  it('mostra a dica do dia ao passar o mouse', () => {
    responderTudo();

    const coluna = [...tela.querySelectorAll<HTMLElement>('.coluna-dia')].pop() as HTMLElement;
    coluna.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect(texto(tela.querySelector('.dica'))).toContain('10/12');
    expect(texto(tela.querySelector('.dica'))).toContain('US$ 4,50');
  });

  it('mostra o estado de erro quando a API está fora', () => {
    http.expectOne(`${API_URL}/developers`).flush(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();

    expect(tela.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível carregar os dados');
  });
});
