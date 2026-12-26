import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CENARIOS_DE_ERRO } from './erros';
import { PaginaSimularErros } from './pagina-simular-erros';

describe('PaginaSimularErros', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrir() {
    const fixture = TestBed.createComponent(PaginaSimularErros);
    fixture.detectChanges();
    return fixture;
  }

  it('mostra um cartão por cenário, com o método e a URL', () => {
    const tela: HTMLElement = abrir().nativeElement;

    expect(tela.querySelectorAll('.erro-cartao').length).toBe(CENARIOS_DE_ERRO.length);
    expect(tela.querySelector('.erro-metodo')?.textContent).toBe('POST');
  });

  it('manda o evento inválido e mostra status, código, mensagem da tela e os campos', () => {
    const fixture = abrir();
    const tela: HTMLElement = fixture.nativeElement;

    (tela.querySelector('.erro-cartao .botao') as HTMLButtonElement).click();
    const req = http.expectOne('http://localhost:8080/events');
    expect(req.request.method).toBe('POST');
    expect(req.request.body.tool).toBe('chatgpt');
    req.flush(
      {
        code: 'VALIDATION_ERROR',
        message: 'a requisição tem erros de validação',
        errors: [{ field: 'tool', message: 'deve ser um de: devin, copilot, bedrock' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    const resultado = tela.querySelector('.erro-resultado')!;
    expect(resultado.querySelector('.erro-status')?.textContent).toBe('400');
    expect(resultado.textContent).toContain('VALIDATION_ERROR');
    expect(resultado.textContent).toContain('✓ como esperado');
    expect(resultado.textContent).toContain('Na tela: Dados inválidos');
    expect(resultado.querySelector('.erro-campos')?.textContent).toContain('tool');
  });

  it('no evento repetido, manda duas vezes e mostra a segunda resposta (409)', () => {
    const fixture = abrir();
    const indice = CENARIOS_DE_ERRO.findIndex((c) => c.id === 'evento-repetido');
    const botao = fixture.nativeElement.querySelectorAll('.erro-cartao .botao')[indice] as HTMLButtonElement;

    botao.click();
    http.expectOne('http://localhost:8080/events').flush({}, { status: 201, statusText: 'Created' });
    http
      .expectOne('http://localhost:8080/events')
      .flush({ code: 'DUPLICATE_EVENT', message: 'esse event_id já foi gravado' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    const cartao = fixture.nativeElement.querySelectorAll('.erro-cartao')[indice] as HTMLElement;
    expect(cartao.querySelector('.erro-status')?.textContent).toBe('409');
    expect(cartao.textContent).toContain('Na tela: Evento repetido');
  });
});
