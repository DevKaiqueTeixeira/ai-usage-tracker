// Formatação de valores para a tela, no padrão brasileiro.
// Funções puras: recebem um valor e devolvem texto, fáceis de testar.

import { UsageUnit } from './tipos';

const DOLAR_2_CASAS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' });
const DOLAR_4_CASAS = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

/**
 * Formata dólares no padrão brasileiro: 28.13 → "US$ 28,13".
 * Valores abaixo de 1 centavo ganham até 4 casas para não virarem "US$ 0,00".
 */
export function formatarDolar(valor: number): string {
  const formato = valor > 0 && valor < 0.01 ? DOLAR_4_CASAS : DOLAR_2_CASAS;
  return formato.format(valor);
}

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const SINGULAR: Record<UsageUnit, string> = {
  ACUs: 'ACU',
  'requisições': 'requisição',
  tokens: 'token',
};

/** Formata consumo com a unidade: 1240 → "1.240 tokens", 1 → "1 requisição". */
export function formatarQuantidade(valor: number, unidade: UsageUnit): string {
  const nome = valor === 1 ? SINGULAR[unidade] : unidade;
  return `${NUMERO.format(valor)} ${nome}`;
}

const DATA_HORA = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "2026-12-15T10:30:00Z" → "15 de dez. de 2026, 07:30" (no fuso de quem está vendo). */
export function formatarDataHora(iso: string): string {
  return DATA_HORA.format(new Date(iso));
}

const MES_POR_EXTENSO = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

/** "2026-12" → "dezembro de 2026". */
export function formatarMes(mes: string): string {
  const [ano, numero] = mes.split('-').map(Number);
  return MES_POR_EXTENSO.format(new Date(ano, numero - 1, 1));
}

/** Mês de hoje no formato da API: "2026-12". */
export function mesAtual(hoje = new Date()): string {
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
}
