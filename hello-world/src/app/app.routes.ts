import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'chat' },
  {
    path: 'chat',
    title: 'Chat · AI Usage Tracker',
    loadComponent: () =>
      import('./features/chat/pagina-chat/pagina-chat.component').then(
        (m) => m.PaginaChatComponent,
      ),
  },
  { path: '**', redirectTo: 'chat' },
];
