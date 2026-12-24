import { Routes } from '@angular/router';

import { PaginaChat } from './pagina-chat';
import { PaginaConsumo } from './pagina-consumo';

/** Telas do app. A de consumo é a pedida no case; o chat é um extra. */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'consumo' },
  { path: 'consumo', component: PaginaConsumo, title: 'Consumo · AI Usage Tracker' },
  { path: 'chat', component: PaginaChat, title: 'Chat · AI Usage Tracker' },
  { path: '**', redirectTo: 'consumo' },
];
