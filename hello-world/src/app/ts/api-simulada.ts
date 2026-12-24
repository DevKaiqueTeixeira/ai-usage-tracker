// API simulada: responde às chamadas /api como a API em Go do case vai responder.
// É um interceptor do HttpClient, então o ConsumoService já faz requisições de verdade.
// Quando a API existir, basta tirar este interceptor do app.config.ts.

import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, mergeMap, of, throwError, timer } from 'rxjs';

import { API_URL, LIMITE_EVENTOS } from './consumo.service';
import { EVENTOS_SIMULADOS } from './dados-simulados';
import { mesAtual } from './formatacao';
import { Summary, UsageEvent } from './tipos';

/** Tempo de resposta simulado, para dar para ver o estado de carregando. */
const ATRASO_MS = 500;

/** Developer que sempre recebe erro 500, para testar o estado de erro da tela. */
export const DEV_COM_ERRO = 'dev-erro';

const ROTA = /^\/api\/developers\/([^/]+)\/(summary|events)$/;
const FORMATO_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export const apiSimuladaInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_URL)) return next(req);
  return responder(req);
};

function responder(req: HttpRequest<unknown>): Observable<HttpResponse<unknown>> {
  // Lê caminho e parâmetros juntos, venham eles em `params` ou escritos na própria URL.
  const endereco = new URL(req.urlWithParams, 'http://api-simulada');
  const parametro = (nome: string) => endereco.searchParams.get(nome);
  const rota = ROTA.exec(endereco.pathname);
  if (!rota || req.method !== 'GET') return erro(req, 404, { message: 'rota não encontrada' });

  const developerId = decodeURIComponent(rota[1]);
  if (developerId === DEV_COM_ERRO) return erro(req, 500, { message: 'falha simulada no servidor' });

  const eventos = EVENTOS_SIMULADOS.filter((e) => e.developer_id === developerId);
  if (eventos.length === 0) return erro(req, 404, { message: `developer ${developerId} sem dados` });

  if (rota[2] === 'summary') {
    const mes = parametro('month') ?? mesAtual();
    if (!FORMATO_MES.test(mes)) {
      return erro(req, 400, { errors: [{ field: 'month', message: 'deve estar no formato YYYY-MM' }] });
    }
    return sucesso(calcularResumo(eventos, developerId, mes));
  }

  const limite = Number(parametro('limit') ?? LIMITE_EVENTOS);
  if (!Number.isInteger(limite) || limite < 1 || limite > 100) {
    return erro(req, 400, { errors: [{ field: 'limit', message: 'deve ser um inteiro entre 1 e 100' }] });
  }
  return sucesso({ items: ordenarMaisRecentes(eventos).slice(0, limite) });
}

/** Monta o resumo do mês a partir dos eventos, como o case descreve. */
export function calcularResumo(eventos: UsageEvent[], developerId: string, mes: string): Summary {
  const doMes = ordenarMaisRecentes(eventos.filter((e) => e.timestamp.startsWith(mes)));
  const porFerramenta: Summary['by_tool'] = {};
  let custoTotal = 0;

  for (const e of doMes) {
    const atual = porFerramenta[e.tool] ?? { quantity: 0, cost_usd: 0, events: 0 };
    porFerramenta[e.tool] = {
      quantity: arredondar(atual.quantity + e.quantity),
      cost_usd: arredondar(atual.cost_usd + e.cost_usd),
      events: atual.events + 1,
    };
    custoTotal += e.cost_usd;
  }

  return {
    developer_id: developerId,
    month: mes,
    total_cost_usd: arredondar(custoTotal),
    total_events: doMes.length,
    by_tool: porFerramenta,
    last_activity: doMes[0]?.timestamp ?? null,
  };
}

function ordenarMaisRecentes(eventos: UsageEvent[]): UsageEvent[] {
  return [...eventos].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

/** Duas casas decimais, para não sobrar 33.760000000000005. */
function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

function sucesso(body: unknown): Observable<HttpResponse<unknown>> {
  return of(new HttpResponse({ status: 200, body })).pipe(delay(ATRASO_MS));
}

function erro(req: HttpRequest<unknown>, status: number, error: unknown): Observable<never> {
  return timer(ATRASO_MS).pipe(
    mergeMap(() => throwError(() => new HttpErrorResponse({ status, error, url: req.urlWithParams }))),
  );
}
