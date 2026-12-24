import { DolarPipe } from './dolar.pipe';
import { QuantidadePipe } from './quantidade.pipe';

// Intl usa espaço não separável entre "US$" e o número; normalizamos para comparar.
const semEspacoEspecial = (texto: string) => texto.replace(/\u00a0/g, ' ');

describe('DolarPipe', () => {
  const pipe = new DolarPipe();

  it('usa vírgula decimal e duas casas', () => {
    expect(semEspacoEspecial(pipe.transform(28.13))).toBe('US$ 28,13');
    expect(semEspacoEspecial(pipe.transform(1234.5))).toBe('US$ 1.234,50');
  });

  it('mostra até quatro casas para valores menores que um centavo', () => {
    expect(semEspacoEspecial(pipe.transform(0.0083))).toBe('US$ 0,0083');
  });

  it('mostra zero com duas casas', () => {
    expect(semEspacoEspecial(pipe.transform(0))).toBe('US$ 0,00');
  });
});

describe('QuantidadePipe', () => {
  const pipe = new QuantidadePipe();

  it('separa milhar e usa a unidade no plural', () => {
    expect(pipe.transform(1240, 'tokens')).toBe('1.240 tokens');
    expect(pipe.transform(1.4, 'ACUs')).toBe('1,4 ACUs');
  });

  it('usa a unidade no singular quando a quantidade é 1', () => {
    expect(pipe.transform(1, 'requisições')).toBe('1 requisição');
  });
});
