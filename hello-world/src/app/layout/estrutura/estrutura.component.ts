import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface ItemMenu {
  rota: string;
  rotulo: string;
}

/** Telas do sistema. A tela de consumo do case entra aqui quando existir. */
const MENU: ItemMenu[] = [{ rota: '/chat', rotulo: 'Chat' }];

/** Estrutura base de todas as telas: barra preta no topo + conteúdo da rota. */
@Component({
  selector: 'app-estrutura',
  imports: [RouterLink, RouterLinkActive],
  host: { class: 'flex h-dvh flex-col bg-tinta' },
  template: `
    <header class="flex h-14 shrink-0 items-center gap-8 px-6 text-papel">
      <a
        routerLink="/"
        class="flex items-center gap-2 text-[15px] font-semibold tracking-tight focus-visible:outline-2
               focus-visible:outline-violeta-vivo"
      >
        <span class="size-2.5 rounded-full bg-violeta-vivo" aria-hidden="true"></span>
        AI Usage Tracker
      </a>
      <nav class="flex gap-1 text-sm" aria-label="Telas">
        @for (item of menu; track item.rota) {
          <a
            [routerLink]="item.rota"
            routerLinkActive="!text-papel underline decoration-violeta-vivo decoration-2 underline-offset-[6px]"
            class="rounded px-2 py-1 text-neutral-400 transition-colors hover:text-papel
                   focus-visible:outline-2 focus-visible:outline-violeta-vivo"
          >
            {{ item.rotulo }}
          </a>
        }
      </nav>
    </header>

    <main class="flex min-h-0 flex-1">
      <ng-content />
    </main>
  `,
})
export class EstruturaComponent {
  protected readonly menu = MENU;
}
