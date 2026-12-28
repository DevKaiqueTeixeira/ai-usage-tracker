import {
  EventoDe,
  filtrarPorMes,
  indicadores,
  marcasDoEixo,
  mesesComEventos,
  porDia,
  porFerramenta,
  porPessoa,
  respostasPorIa,
  saudeDaApi,
} from './analise';
import { RegistroLog, RegistroRequisicao } from './types';

function ev(dados: Partial<EventoDe>): EventoDe {
  return {
    event_id: crypto.randomUUID(),
    developer_id: 'dev-123',
    tool: 'devin',
    quantity: 1,
    cost_usd: 1,
    timestamp: '2026-12-10T10:00:00Z',
    ...dados,
  };
}

const eventos: EventoDe[] = [
  ev({ tool: 'devin', quantity: 2, cost_usd: 4.5, timestamp: '2026-12-10T10:00:00Z' }),
  ev({ tool: 'copilot', quantity: 40, cost_usd: 1.6, timestamp: '2026-12-10T15:00:00Z' }),
  ev({ developer_id: 'dev-456', tool: 'bedrock', quantity: 20000, cost_usd: 7.6, timestamp: '2026-12-12T09:00:00Z' }),
  ev({ developer_id: 'dev-456', tool: 'devin', quantity: 1, cost_usd: 2.3, timestamp: '2026-11-28T09:00:00Z' }),
];

describe('analise', () => {
  it('lista os meses com eventos e filtra por mês', () => {
    expect(mesesComEventos(eventos)).toEqual(['2026-12', '2026-11']);
    expect(filtrarPorMes(eventos, '2026-11').length).toBe(1);
    expect(filtrarPorMes(eventos, '').length).toBe(4);
  });

  it('calcula os indicadores do período', () => {
    expect(indicadores(eventos)).toEqual({ custoTotal: 16, totalEventos: 4, custoMedio: 4, pessoasComConsumo: 2 });
    expect(indicadores([])).toEqual({ custoTotal: 0, totalEventos: 0, custoMedio: 0, pessoasComConsumo: 0 });
  });

  it('separa por ferramenta sem somar quantidades de unidades diferentes', () => {
    const [devin, copilot, bedrock] = porFerramenta(eventos);
    expect(devin).toEqual(jasmine.objectContaining({ tool: 'devin', custo: 6.8, eventos: 2, quantidade: 3 }));
    expect(copilot.quantidade).toBe(40);
    expect(bedrock.quantidade).toBe(20000);
    expect(devin.parte + copilot.parte + bedrock.parte).toBeCloseTo(1, 5);
    expect(bedrock.custoPorUnidade).toBeCloseTo(7.6 / 20000, 10);
  });

  it('ordena as pessoas pelo custo e usa o nome do cadastro', () => {
    const pessoas = porPessoa(eventos, [{ developer_id: 'dev-123', name: 'Kaique de Lima' }]);
    expect(pessoas.map((p) => [p.nome, p.total])).toEqual([
      ['dev-456', 9.9],
      ['Kaique de Lima', 6.1],
    ]);
    expect(pessoas[0].porFerramenta).toEqual({ devin: 2.3, copilot: 0, bedrock: 7.6 });
  });

  it('soma por dia e preenche com zero os dias sem gasto', () => {
    const dias = porDia(filtrarPorMes(eventos, '2026-12'));
    expect(dias.map((d) => d.dia)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
    expect(dias[0].total).toBe(6.1);
    expect(dias[0].porFerramenta).toEqual({ devin: 4.5, copilot: 1.6, bedrock: 0 });
    expect(dias[1].total).toBe(0);
    expect(porDia([])).toEqual([]);
  });

  it('resume a saúde da API: taxa de sucesso, p95 e erros mais comuns', () => {
    const req = (status: number, duration_ms: number, code?: string): RegistroRequisicao => ({
      id: crypto.randomUUID(), timestamp: '2026-12-26T10:00:00.000Z', method: 'POST', path: '/events',
      status, duration_ms, origin: 'curl', code,
    });
    const s = saudeDaApi([
      ...Array.from({ length: 16 }, (_, i) => req(201, i + 1)),
      req(400, 30, 'VALIDATION_ERROR'), req(400, 40, 'VALIDATION_ERROR'), req(409, 50, 'DUPLICATE_EVENT'), req(500, 100, 'INTERNAL_ERROR'),
    ]);
    expect(s.total).toBe(20);
    expect(s.sucesso).toBe(16);
    expect(s.errosCliente).toBe(3);
    expect(s.errosServidor).toBe(1);
    expect(s.taxaSucesso).toBe(0.8);
    expect(s.duracaoP95).toBe(50);
    expect(s.codigos[0]).toEqual({ codigo: 'VALIDATION_ERROR', status: 400, total: 2 });
  });

  it('calcula a taxa de resposta de cada IA do chat', () => {
    const log = (ai: string, status: 'success' | 'error') => ({ ai, status }) as RegistroLog;
    expect(respostasPorIa([log('GPT', 'success'), log('GPT', 'error'), log('Devin', 'success')])).toEqual([
      { ia: 'Devin', enviadas: 1, respondidas: 1, taxa: 1 },
      { ia: 'GPT', enviadas: 2, respondidas: 1, taxa: 0.5 },
    ]);
  });

  it('gera marcas redondas no eixo, cobrindo o maior valor', () => {
    expect(marcasDoEixo(36)).toEqual([0, 20, 40]);
    expect(marcasDoEixo(9)).toEqual([0, 5, 10]);
    expect(marcasDoEixo(0)).toEqual([0]);
  });
});
