import { HttpErrorResponse } from '@angular/common/http';

import { descreverErroApi, traduzirErro } from './traduzir-erro';

function erroHttp(status: number, corpo: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: corpo });
}

describe('traduzirErro', () => {
  it('usa a mensagem do código quando a API manda um conhecido', () => {
    const tela = traduzirErro(erroHttp(404, { code: 'ROUTE_NOT_FOUND', message: 'a API não tem o endereço GET /x' }));

    expect(tela.codigo).toBe('ROUTE_NOT_FOUND');
    expect(tela.titulo).toBe('Página não encontrada');
  });

  it('diferencia dois 404 pelo código', () => {
    expect(traduzirErro(erroHttp(404, { code: 'NO_DATA', message: 'developer sem dados' })).titulo).toBe('Sem dados');
    expect(traduzirErro(erroHttp(404, { code: 'DEVELOPER_NOT_FOUND', message: '...' })).titulo).toBe(
      'Programador não encontrado',
    );
  });

  it('cai na mensagem do status quando não há código', () => {
    const tela = traduzirErro(erroHttp(500, 'erro em texto'));

    expect(tela.codigo).toBeNull();
    expect(tela.titulo).toBe('Erro interno');
  });

  it('trata a API fora do ar (status 0)', () => {
    expect(traduzirErro(erroHttp(0)).titulo).toBe('Sem conexão');
  });

  it('usa a mensagem genérica para um status desconhecido', () => {
    expect(traduzirErro(erroHttp(418)).titulo).toBe('Erro inesperado');
  });

  it('traz os campos recusados e os junta numa frase', () => {
    const erro = erroHttp(400, {
      code: 'VALIDATION_ERROR',
      message: 'a requisição tem erros de validação',
      errors: [
        { field: 'tool', message: 'deve ser um de: devin, copilot, bedrock' },
        { field: 'quantity', message: 'deve ser maior que 0' },
      ],
    });

    expect(traduzirErro(erro).campos.length).toBe(2);
    expect(descreverErroApi(erro)).toBe(
      'Dados recusados: tool deve ser um de: devin, copilot, bedrock; quantity deve ser maior que 0.',
    );
  });

  it('descreve um erro sem campos pelo título e pela mensagem', () => {
    expect(descreverErroApi(erroHttp(409, { code: 'DUPLICATE_EVENT', message: '...' }))).toBe(
      'Evento repetido: Esse evento já foi registrado e não foi gravado de novo.',
    );
  });
});
