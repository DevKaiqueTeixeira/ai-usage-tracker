import { Component, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

import { DYNAMO_UI_URL } from './endpoints/api';

/**
 * Tela Tabela (extra): mostra as tabelas do DynamoDB do LocalStack num iframe,
 * usando o dynamodb-admin (container dynamo-ui, porta 8001).
 * Visual: html/pagina-tabela.html | Estilos: css/tabela.css
 */
@Component({
  selector: 'app-pagina-tabela',
  templateUrl: '../html/pagina-tabela.html',
})
export class PaginaTabela {
  protected readonly endereco = DYNAMO_UI_URL;
  /** O Angular só aceita um endereço em [src] de iframe depois de marcado como confiável. */
  protected readonly enderecoSeguro = inject(DomSanitizer).bypassSecurityTrustResourceUrl(DYNAMO_UI_URL);
}
