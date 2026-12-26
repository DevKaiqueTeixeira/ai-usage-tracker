import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from './endpoints/api';
import { RequisicoesApi } from './requisicoes-api';
import { RegistroRequisicao } from './types';

function req(dados: Partial<RegistroRequisicao>): RegistroRequisicao {
  return {
    id: crypto.randomUUID(),
    timestamp: '2026-12-26T12:00:00.000Z',
    method: 'POST',
    path: '/events',
    status: 201,
    duration_ms: 12,
    origin: 'curl',
    ...dados,
  };
}

describe('RequisicoesApi', () => {
  let fixture: ComponentFixture<RequisicoesApi>;
  let tela: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RequisicoesApi],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RequisicoesApi);
    tela = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function responder(items: RegistroRequisicao[]): void {
    const pedido = http.expectOne((r) => r.url === `${API_URL}/request-logs`);
    expect(pedido.request.params.get('limit')).toBe('200');
    pedido.flush({ items });
    fixture.detectChanges();
  }

  it('mostra o status, o código e os campos recusados de cada requisição', () => {
    responder([
      req({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'a requisição tem erros de validação',
        errors: [{ field: 'tool', message: 'deve ser um de: devin, copilot, bedrock' }],
      }),
      req({ status: 409, code: 'DUPLICATE_EVENT', message: 'event_id já registrado' }),
      req({ status: 201 }),
    ]);

    const linhas = tela.querySelectorAll('tbody tr');
    expect(linhas.length).toBe(3);
    expect(linhas[0].textContent).toContain('400');
    expect(linhas[0].textContent).toContain('Dados inválidos');
    expect(linhas[0].textContent).toContain('VALIDATION_ERROR');
    expect(linhas[0].textContent).toContain('deve ser um de: devin, copilot, bedrock');
    expect(linhas[0].textContent).toContain('curl / seed');
    expect(linhas[1].textContent).toContain('DUPLICATE_EVENT');
    expect(tela.querySelector('.logs-totais')?.textContent).toContain('2 com erro');
    expect(tela.querySelector('.status-resumo')?.textContent).toContain('201');
  });

  it('filtra só os erros', () => {
    responder([req({ status: 400, code: 'VALIDATION_ERROR', message: 'x' }), req({ status: 201 })]);

    const filtro = tela.querySelector('select') as HTMLSelectElement;
    filtro.value = 'erro';
    filtro.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const linhas = tela.querySelectorAll('tbody tr');
    expect(linhas.length).toBe(1);
    expect(linhas[0].textContent).toContain('400');
  });

  it('mostra o estado vazio e o de erro', () => {
    responder([]);
    expect(tela.textContent).toContain('Nenhuma requisição registrada ainda');

    (tela.querySelector('.botao') as HTMLButtonElement).click();
    http.expectOne((r) => r.url === `${API_URL}/request-logs`).flush(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();
    expect(tela.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível carregar as requisições');
  });
});
