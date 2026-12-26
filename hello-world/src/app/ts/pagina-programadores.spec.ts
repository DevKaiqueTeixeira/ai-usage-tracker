import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { API_URL } from './consumo.service';
import { PaginaProgramadores } from './pagina-programadores';
import { Programador } from './tipos';

const URL = `${API_URL}/developers`;

describe('PaginaProgramadores', () => {
  let fixture: ComponentFixture<PaginaProgramadores>;
  let tela: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaginaProgramadores],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaProgramadores);
    tela = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function responderLista(items: Programador[]): void {
    http.expectOne(URL).flush({ items });
    fixture.detectChanges();
  }

  function preencher(nome: 'developer_id' | 'name', valor: string): void {
    const campo = tela.querySelector<HTMLInputElement>(`input[name="${nome}"]`)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function salvar(): void {
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function clicarNaLinha(nome: string, botao: 'Editar' | 'Excluir'): void {
    const linha = Array.from(tela.querySelectorAll('tbody tr')).find((tr) => tr.textContent?.includes(nome))!;
    Array.from(linha.querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.trim() === botao)!
      .click();
    fixture.detectChanges();
  }

  function nomesNaTabela(): string[] {
    return Array.from(tela.querySelectorAll('tbody .nome')).map((td) => td.textContent?.trim() ?? '');
  }

  it('mostra a lista de programadores', () => {
    responderLista([
      { developer_id: 'dev-456', name: 'Evellyn Cristina' },
      { developer_id: 'dev-123', name: 'Kaique de Lima' },
    ]);

    expect(nomesNaTabela()).toEqual(['Evellyn Cristina', 'Kaique de Lima']);
  });

  it('mostra o estado vazio e o de erro', () => {
    responderLista([]);
    expect(tela.querySelector('.estado-titulo')?.textContent).toContain('Ninguém cadastrado');

    fixture.componentInstance['carregar'](); // como o botão "Tentar novamente"

    http.expectOne(URL).error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();
    expect(tela.querySelector('.estado-erro')?.textContent).toContain('Não foi possível falar com a API');
  });

  it('cadastra com POST e coloca a pessoa na lista em ordem alfabética', () => {
    responderLista([{ developer_id: 'dev-123', name: 'Kaique de Lima' }]);
    preencher('developer_id', ' dev-999 ');
    preencher('name', 'Ana Souza');
    salvar();

    const pedido = http.expectOne(URL);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ developer_id: 'dev-999', name: 'Ana Souza' });
    pedido.flush({ developer_id: 'dev-999', name: 'Ana Souza' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();

    expect(nomesNaTabela()).toEqual(['Ana Souza', 'Kaique de Lima']);
    expect(tela.querySelector('.aviso')?.textContent).toContain('Ana Souza foi cadastrado');
    expect(tela.querySelector<HTMLInputElement>('input[name="developer_id"]')!.value).toBe('');
  });

  it('mostra em português os erros que a API devolve', () => {
    responderLista([]);
    preencher('developer_id', 'dev-123');
    preencher('name', 'Repetido');
    salvar();

    http.expectOne(URL).flush(
      { errors: [{ field: 'developer_id', message: 'já existe um programador com esse ID' }] },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(tela.querySelector('.aviso-erro')?.textContent).toContain('ID: já existe um programador com esse ID.');
  });

  it('edita com PUT só o nome, sem deixar mudar o ID', () => {
    responderLista([{ developer_id: 'dev-123', name: 'Kaique de Lima' }]);
    clicarNaLinha('Kaique de Lima', 'Editar');

    expect(tela.querySelector<HTMLInputElement>('input[name="developer_id"]')!.disabled).toBeTrue();
    preencher('name', 'Kaique de Lima Teixeira');
    salvar();

    const pedido = http.expectOne(`${URL}/dev-123`);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual({ name: 'Kaique de Lima Teixeira' });
    pedido.flush({ developer_id: 'dev-123', name: 'Kaique de Lima Teixeira' });
    fixture.detectChanges();

    expect(nomesNaTabela()).toEqual(['Kaique de Lima Teixeira']);
  });

  it('exclui com DELETE depois de confirmar, e não exclui se cancelar', () => {
    responderLista([
      { developer_id: 'dev-123', name: 'Kaique de Lima' },
      { developer_id: 'dev-012', name: 'Mariana Elisa' },
    ]);
    const confirmar = spyOn(window, 'confirm').and.returnValue(false);

    clicarNaLinha('Mariana Elisa', 'Excluir');
    http.expectNone(`${URL}/dev-012`);

    confirmar.and.returnValue(true);
    clicarNaLinha('Mariana Elisa', 'Excluir');
    const pedido = http.expectOne(`${URL}/dev-012`);
    expect(pedido.request.method).toBe('DELETE');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(nomesNaTabela()).toEqual(['Kaique de Lima']);
  });
});
