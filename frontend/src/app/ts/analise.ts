// Cálculos da tela Visão de dados. Funções puras: recebem as listas que vieram da API e
// devolvem os números dos gráficos. Ficam separadas da tela para serem testadas sozinhas.

import { FERRAMENTAS } from './dados';
import { Programador, RegistroLog, RegistroRequisicao, Tool, UsageEvent } from './types';

/** Ordem fixa das ferramentas nos gráficos (a cor segue a ferramenta, nunca a posição). */
export const ORDEM_FERRAMENTAS: Tool[] = ['devin', 'copilot', 'bedrock'];

export type EventoDe = UsageEvent & { developer_id: string };
export type PorFerramenta = Record<Tool, number>;

const zerado = (): PorFerramenta => ({ devin: 0, copilot: 0, bedrock: 0 });
const arredondar = (valor: number) => Math.round(valor * 100) / 100;

/** Meses que têm eventos, do mais recente para o mais antigo ("2026-12", "2026-11"…). */
export function mesesComEventos(eventos: EventoDe[]): string[] {
  return [...new Set(eventos.map((e) => e.timestamp.slice(0, 7)))].sort().reverse();
}

/** mes vazio = todos os meses. */
export function filtrarPorMes(eventos: EventoDe[], mes: string): EventoDe[] {
  return mes ? eventos.filter((e) => e.timestamp.startsWith(mes)) : eventos;
}

export interface Indicadores {
  custoTotal: number;
  totalEventos: number;
  custoMedio: number;
  pessoasComConsumo: number;
}

export function indicadores(eventos: EventoDe[]): Indicadores {
  const custoTotal = arredondar(eventos.reduce((soma, e) => soma + e.cost_usd, 0));
  return {
    custoTotal,
    totalEventos: eventos.length,
    custoMedio: eventos.length ? arredondar(custoTotal / eventos.length) : 0,
    pessoasComConsumo: new Set(eventos.map((e) => e.developer_id)).size,
  };
}

export interface LinhaFerramenta {
  tool: Tool;
  nome: string;
  custo: number;
  eventos: number;
  /** Na unidade da ferramenta (ACUs, requisições ou tokens): nunca somada entre ferramentas. */
  quantidade: number;
  /** Parte do custo total, de 0 a 1. */
  parte: number;
  /** Custo médio de uma unidade (US$ por ACU, por requisição ou por token). */
  custoPorUnidade: number;
}

export function porFerramenta(eventos: EventoDe[]): LinhaFerramenta[] {
  const total = eventos.reduce((soma, e) => soma + e.cost_usd, 0);
  return ORDEM_FERRAMENTAS.map((tool) => {
    const daFerramenta = eventos.filter((e) => e.tool === tool);
    const custo = daFerramenta.reduce((soma, e) => soma + e.cost_usd, 0);
    const quantidade = daFerramenta.reduce((soma, e) => soma + e.quantity, 0);
    return {
      tool,
      nome: FERRAMENTAS[tool].nome,
      custo: arredondar(custo),
      eventos: daFerramenta.length,
      quantidade,
      parte: total ? custo / total : 0,
      custoPorUnidade: quantidade ? custo / quantidade : 0,
    };
  });
}

export interface LinhaPessoa {
  developerId: string;
  nome: string;
  total: number;
  porFerramenta: PorFerramenta;
}

/** Custo de cada pessoa, do maior para o menor. Quem não está cadastrado aparece pelo ID. */
export function porPessoa(eventos: EventoDe[], programadores: Programador[]): LinhaPessoa[] {
  const linhas = new Map<string, LinhaPessoa>();
  for (const e of eventos) {
    const linha = linhas.get(e.developer_id) ?? {
      developerId: e.developer_id,
      nome: programadores.find((p) => p.developer_id === e.developer_id)?.name ?? e.developer_id,
      total: 0,
      porFerramenta: zerado(),
    };
    linha.total += e.cost_usd;
    linha.porFerramenta[e.tool] += e.cost_usd;
    linhas.set(e.developer_id, linha);
  }
  return [...linhas.values()]
    .map((l) => ({ ...l, total: arredondar(l.total) }))
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

export interface Dia {
  /** "2026-12-15" (UTC, o mesmo dia do timestamp do evento). */
  dia: string;
  total: number;
  porFerramenta: PorFerramenta;
}

/** Gasto de cada dia, do primeiro ao último dia com evento, com os dias sem gasto zerados. */
export function porDia(eventos: EventoDe[]): Dia[] {
  if (eventos.length === 0) return [];
  const somas = new Map<string, Dia>();
  for (const e of eventos) {
    const dia = e.timestamp.slice(0, 10);
    const linha = somas.get(dia) ?? { dia, total: 0, porFerramenta: zerado() };
    linha.total += e.cost_usd;
    linha.porFerramenta[e.tool] += e.cost_usd;
    somas.set(dia, linha);
  }
  const dias = [...somas.keys()].sort();
  const resultado: Dia[] = [];
  for (let d = new Date(`${dias[0]}T00:00:00Z`); d <= new Date(`${dias[dias.length - 1]}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const dia = d.toISOString().slice(0, 10);
    resultado.push(somas.get(dia) ?? { dia, total: 0, porFerramenta: zerado() });
  }
  return resultado.map((d) => ({ ...d, total: arredondar(d.total) }));
}

export interface SaudeApi {
  total: number;
  sucesso: number;
  errosCliente: number;
  errosServidor: number;
  /** De 0 a 1. */
  taxaSucesso: number;
  duracaoMedia: number;
  /** 95% das requisições responderam em até este tempo (ms). */
  duracaoP95: number;
  /** Códigos de erro mais comuns, do mais frequente para o menos. */
  codigos: { codigo: string; status: number; total: number }[];
}

export function saudeDaApi(requisicoes: RegistroRequisicao[]): SaudeApi {
  const total = requisicoes.length;
  const sucesso = requisicoes.filter((r) => r.status < 400).length;
  const errosServidor = requisicoes.filter((r) => r.status >= 500).length;
  const duracoes = requisicoes.map((r) => r.duration_ms).sort((a, b) => a - b);
  const codigos = new Map<string, { codigo: string; status: number; total: number }>();
  for (const r of requisicoes) {
    if (!r.code) continue;
    const item = codigos.get(r.code) ?? { codigo: r.code, status: r.status, total: 0 };
    item.total += 1;
    codigos.set(r.code, item);
  }
  return {
    total,
    sucesso,
    errosCliente: total - sucesso - errosServidor,
    errosServidor,
    taxaSucesso: total ? sucesso / total : 0,
    duracaoMedia: total ? Math.round(duracoes.reduce((s, d) => s + d, 0) / total) : 0,
    duracaoP95: total ? duracoes[Math.min(total - 1, Math.ceil(total * 0.95) - 1)] : 0,
    codigos: [...codigos.values()].sort((a, b) => b.total - a.total || a.codigo.localeCompare(b.codigo)),
  };
}

export interface RespostaPorIa {
  ia: string;
  enviadas: number;
  respondidas: number;
  /** De 0 a 1. */
  taxa: number;
}

/** No chat simulado: quantas mensagens cada IA respondeu, da maior taxa para a menor. */
export function respostasPorIa(logs: RegistroLog[]): RespostaPorIa[] {
  const porIa = new Map<string, RespostaPorIa>();
  for (const l of logs) {
    const item = porIa.get(l.ai) ?? { ia: l.ai, enviadas: 0, respondidas: 0, taxa: 0 };
    item.enviadas += 1;
    if (l.status === 'success') item.respondidas += 1;
    porIa.set(l.ai, item);
  }
  return [...porIa.values()]
    .map((i) => ({ ...i, taxa: i.respondidas / i.enviadas }))
    .sort((a, b) => b.taxa - a.taxa || a.ia.localeCompare(b.ia));
}

/** Marcas do eixo de valor: 0 e mais 3 valores "redondos" até cobrir o maior. */
export function marcasDoEixo(maior: number): number[] {
  if (maior <= 0) return [0];
  const passoBruto = maior / 3;
  const potencia = 10 ** Math.floor(Math.log10(passoBruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= passoBruto) ?? passoBruto;
  return [0, passo, passo * 2, passo * 3].filter((v, i) => i === 0 || v - passo < maior);
}
