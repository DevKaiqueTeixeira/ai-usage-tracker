import { Pipe, PipeTransform } from '@angular/core';

import { UsageUnit } from '../../core/models/ai-provider.model';

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const SINGULAR: Record<UsageUnit, string> = {
  ACUs: 'ACU',
  'requisições': 'requisição',
  tokens: 'token',
};

/** Formata consumo com a unidade: 1240 → "1.240 tokens", 1 → "1 requisição". */
@Pipe({ name: 'quantidade' })
export class QuantidadePipe implements PipeTransform {
  transform(valor: number, unidade: UsageUnit): string {
    const nome = valor === 1 ? SINGULAR[unidade] : unidade;
    return `${NUMERO.format(valor)} ${nome}`;
  }
}
