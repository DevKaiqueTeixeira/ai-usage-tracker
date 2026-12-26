import { Routes } from '@angular/router';

import { PaginaChat } from './pagina-chat';
import { PaginaConsumo } from './pagina-consumo';
import { PaginaDocumentacao } from './pagina-documentacao';
import { PaginaEstudos } from './pagina-estudos';
import { PaginaLogs } from './pagina-logs';
import { PaginaProgramadores } from './pagina-programadores';
import { PaginaSimularErros } from './pagina-simular-erros';
import { PaginaTabela } from './pagina-tabela';

/** Telas do app. A de consumo é a pedida no case; as outras são extras. */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'consumo' },
  { path: 'consumo', component: PaginaConsumo, title: 'Consumo · AI Usage Tracker' },
  { path: 'chat', component: PaginaChat, title: 'Chat · AI Usage Tracker' },
  { path: 'programadores', component: PaginaProgramadores, title: 'Programadores · AI Usage Tracker' },
  { path: 'logs', component: PaginaLogs, title: 'Logs · AI Usage Tracker' },
  { path: 'tabela', component: PaginaTabela, title: 'Tabela · AI Usage Tracker' },
  { path: 'documentacao', component: PaginaDocumentacao, title: 'Documentação · AI Usage Tracker' },
  { path: 'simular-erros', component: PaginaSimularErros, title: 'Simular erros · AI Usage Tracker' },
  { path: 'estudos', component: PaginaEstudos, title: 'Estudos · AI Usage Tracker' },
  { path: '**', redirectTo: 'consumo' },
];
