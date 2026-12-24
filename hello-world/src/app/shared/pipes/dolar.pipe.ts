import { Pipe, PipeTransform } from '@angular/core';

const DUAS_CASAS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' });
const QUATRO_CASAS = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

/**
 * Formata dólares no padrão brasileiro: 28.13 → "US$ 28,13".
 * Valores abaixo de 1 centavo ganham até 4 casas para não virarem "US$ 0,00".
 */
@Pipe({ name: 'dolar' })
export class DolarPipe implements PipeTransform {
  transform(valor: number): string {
    const formato = valor > 0 && valor < 0.01 ? QUATRO_CASAS : DUAS_CASAS;
    return formato.format(valor);
  }
}
