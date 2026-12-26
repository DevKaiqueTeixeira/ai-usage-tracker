import { HttpErrorResponse } from '@angular/common/http';

/** Transforma um erro HTTP da API numa frase para a tela. Usado por todas as telas. */
export function descreverErroApi(erro: HttpErrorResponse): string {
  if (erro.status === 0) return 'Não foi possível falar com a API. Confira se ela está rodando.';

  const erros: { field: string; message: string }[] | undefined = erro.error?.errors;
  if (erro.status === 400 && erros?.length) {
    return 'Dados recusados: ' + erros.map((e) => `${e.field} ${e.message}`).join('; ') + '.';
  }
  return `A API respondeu com erro ${erro.status}. Tente de novo em instantes.`;
}
