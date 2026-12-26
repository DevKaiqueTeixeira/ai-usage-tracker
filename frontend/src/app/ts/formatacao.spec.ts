import { formatarDolar, formatarMes, formatarQuantidade, mesAtual } from './formatacao';

// Intl usa espaço não separável entre "US$" e o número; normalizamos para comparar.
const semEspacoEspecial = (texto: string) => texto.replace(/\u00a0/g, ' ');

describe('formatarDolar', () => {
  it('usa vírgula decimal e duas casas', () => {
    expect(semEspacoEspecial(formatarDolar(28.13))).toBe('US$ 28,13');
    expect(semEspacoEspecial(formatarDolar(1234.5))).toBe('US$ 1.234,50');
  });

  it('mostra até quatro casas para valores menores que um centavo', () => {
    expect(semEspacoEspecial(formatarDolar(0.0083))).toBe('US$ 0,0083');
  });

  it('mostra zero com duas casas', () => {
    expect(semEspacoEspecial(formatarDolar(0))).toBe('US$ 0,00');
  });
});

describe('formatarQuantidade', () => {
  it('separa milhar e usa a unidade no plural', () => {
    expect(formatarQuantidade(1240, 'tokens')).toBe('1.240 tokens');
    expect(formatarQuantidade(1.4, 'ACUs')).toBe('1,4 ACUs');
  });

  it('usa a unidade no singular quando a quantidade é 1', () => {
    expect(formatarQuantidade(1, 'requisições')).toBe('1 requisição');
  });
});

describe('meses', () => {
  it('escreve o mês por extenso', () => {
    expect(formatarMes('2026-12')).toBe('dezembro de 2026');
    expect(formatarMes('2026-01')).toBe('janeiro de 2026');
  });

  it('gera o mês atual no formato da API, com zero à esquerda', () => {
    expect(mesAtual(new Date(2026, 2, 5))).toBe('2026-03');
    expect(mesAtual(new Date(2026, 11, 24))).toBe('2026-12');
  });
});
