import { HttpErrorResponse } from '@angular/common/http';

import { CodigoErro, MENSAGEM_DESCONHECIDA, MENSAGEM_POR_CODIGO, MENSAGEM_POR_STATUS } from './codigos';

/** Um campo recusado, no formato do case: { field, message }. */
export interface CampoComErro {
  field: string;
  message: string;
}

/** Corpo de erro que a API devolve: { code, message, errors? }. */
export interface ErroDaApi {
  code: string;
  message: string;
  errors?: CampoComErro[];
}

/** O erro já pronto para a tela. */
export interface ErroTela {
  /** Status HTTP (0 quando a API nem respondeu). */
  status: number;
  /** Código da API, ex.: "NO_DATA"; null se a resposta não trouxe um. */
  codigo: string | null;
  titulo: string;
  mensagem: string;
  /** Campos recusados (erros de validação), já como vieram da API. */
  campos: CampoComErro[];
}

/**
 * Traduz um erro HTTP para a tela. A ordem de decisão:
 * 1. sem resposta (status 0): a API está fora do ar;
 * 2. código conhecido no corpo ("code"): a mensagem daquele erro;
 * 3. senão, a mensagem do status HTTP (400, 404, 500...).
 */
export function traduzirErro(erro: HttpErrorResponse): ErroTela {
  const corpo = lerCorpo(erro.error);
  const codigo = corpo?.code || null;
  const textos =
    erro.status === 0
      ? MENSAGEM_POR_STATUS[0]
      : (codigo && MENSAGEM_POR_CODIGO[codigo as CodigoErro]) || MENSAGEM_POR_STATUS[erro.status] || MENSAGEM_DESCONHECIDA;

  return { status: erro.status, codigo, ...textos, campos: corpo?.errors ?? [] };
}

/** O erro numa frase só, para as telas que mostram uma linha de aviso. */
export function descreverErroApi(erro: HttpErrorResponse): string {
  const tela = traduzirErro(erro);
  if (tela.status === 0) return tela.mensagem;
  if (tela.campos.length) {
    return 'Dados recusados: ' + tela.campos.map((c) => `${c.field} ${c.message}`).join('; ') + '.';
  }
  return `${tela.titulo}: ${tela.mensagem}`;
}

/** Lê o corpo do erro, que pode vir como objeto ou como texto JSON (ex.: respostas em texto). */
function lerCorpo(corpo: unknown): ErroDaApi | null {
  if (typeof corpo === 'string') {
    try {
      corpo = JSON.parse(corpo);
    } catch {
      return null;
    }
  }
  if (corpo && typeof corpo === 'object' && 'code' in corpo) return corpo as ErroDaApi;
  if (corpo && typeof corpo === 'object' && 'errors' in corpo) return { code: '', ...(corpo as object) } as ErroDaApi;
  return null;
}
