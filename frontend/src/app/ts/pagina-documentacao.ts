import { Component } from '@angular/core';

/**
 * Tela Documentação: mostra a documentação da API (OpenAPI) no Swagger UI, num iframe.
 * A página do iframe (public/docs/index.html) é servida pelo próprio frontend, na mesma
 * porta 4200, e lê o openapi.yaml que a API serve em GET /openapi.yaml.
 * Visual: html/pagina-documentacao.html | Estilos: css/tabela.css (mesmo quadro da tela Tabela)
 */
@Component({
  selector: 'app-pagina-documentacao',
  templateUrl: '../html/pagina-documentacao.html',
})
export class PaginaDocumentacao {}
