// Eventos de exemplo usados enquanto a API em Go não existe.
// 3 pessoas, 3 ferramentas e 2 meses, no mesmo formato do evento do case.
// - dev-123: eventos em novembro e dezembro de 2026
// - dev-456: eventos em novembro e dezembro de 2026
// - dev-789: só em novembro (em dezembro a tela mostra o estado vazio)

import { Tool, UsageEvent } from './tipos';

let contador = 0;

function evento(developer_id: string, tool: Tool, quantity: number, cost_usd: number, timestamp: string): UsageEvent {
  contador++;
  return {
    event_id: `00000000-0000-4000-8000-${String(contador).padStart(12, '0')}`,
    developer_id,
    tool,
    quantity,
    cost_usd,
    timestamp,
  };
}

export const EVENTOS_SIMULADOS: UsageEvent[] = [
  evento('dev-123', 'devin', 2.5, 5.63, '2026-12-22T14:05:00Z'),
  evento('dev-123', 'copilot', 42, 1.68, '2026-12-20T09:40:00Z'),
  evento('dev-123', 'bedrock', 18500, 7.03, '2026-12-18T16:20:00Z'),
  evento('dev-123', 'devin', 12.5, 28.13, '2026-12-15T10:30:00Z'),
  evento('dev-123', 'copilot', 15, 0.6, '2026-12-15T09:12:00Z'),
  evento('dev-123', 'bedrock', 42000, 15.96, '2026-12-10T11:00:00Z'),
  evento('dev-123', 'copilot', 88, 3.52, '2026-12-03T13:45:00Z'),
  evento('dev-123', 'devin', 6, 13.5, '2026-11-28T17:10:00Z'),
  evento('dev-123', 'bedrock', 25000, 9.5, '2026-11-21T08:30:00Z'),
  evento('dev-123', 'copilot', 60, 2.4, '2026-11-14T15:00:00Z'),

  evento('dev-456', 'copilot', 120, 4.8, '2026-12-21T10:00:00Z'),
  evento('dev-456', 'bedrock', 64000, 24.32, '2026-12-11T14:30:00Z'),
  evento('dev-456', 'devin', 3.5, 7.88, '2026-11-30T09:15:00Z'),
  evento('dev-456', 'copilot', 35, 1.4, '2026-11-18T16:45:00Z'),

  evento('dev-789', 'devin', 8, 18, '2026-11-25T11:20:00Z'),
  evento('dev-789', 'bedrock', 12000, 4.56, '2026-11-09T10:05:00Z'),
];
