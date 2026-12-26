import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ConsumoService } from './consumo.service';
import { Summary } from '../tipos';

describe('ConsumoService', () => {
  let service: ConsumoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ConsumoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('busca o resumo do mês na URL do case', () => {
    const resumo = { developer_id: 'dev-123', month: '2026-12' } as Summary;
    let recebido: Summary | undefined;

    service.buscarResumo('dev-123', '2026-12').subscribe((r) => (recebido = r));

    const req = http.expectOne('http://localhost:8080/developers/dev-123/summary?month=2026-12');
    expect(req.request.method).toBe('GET');
    req.flush(resumo);
    expect(recebido).toEqual(resumo);
  });

  it('busca os eventos recentes de 5 em 5 por padrão', () => {
    service.buscarEventos('dev-123').subscribe();

    http.expectOne('http://localhost:8080/developers/dev-123/events?limit=5').flush({ items: [] });
  });

  it('escapa caracteres especiais no developer_id', () => {
    service.buscarEventos('dev/1 2', 5).subscribe();

    http.expectOne('http://localhost:8080/developers/dev%2F1%202/events?limit=5').flush({ items: [] });
  });

  it('manda o next_token para pedir a próxima página', () => {
    service.buscarEventos('dev-123', 20, 'abc').subscribe();

    http.expectOne('http://localhost:8080/developers/dev-123/events?limit=20&next_token=abc').flush({ items: [] });
  });
});
