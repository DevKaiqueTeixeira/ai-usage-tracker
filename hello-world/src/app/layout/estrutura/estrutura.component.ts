import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { BotaoComponent } from '../../shared/ui/botao/botao.component';
import { IconeComponent, NomeIcone } from '../../shared/ui/icone/icone.component';

interface ItemMenu {
  rota: string;
  rotulo: string;
  icone: NomeIcone;
}

const MENU: ItemMenu[] = [{ rota: '/chat', rotulo: 'Chat', icone: 'chat' }];

/** Estrutura base de todas as telas: menu lateral preto + área de conteúdo. */
@Component({
  selector: 'app-estrutura',
  imports: [BotaoComponent, IconeComponent, RouterLink, RouterLinkActive],
  host: { class: 'flex h-dvh bg-black' },
  template: `
    <!-- Fundo escuro do menu no celular -->
    @if (menuAberto()) {
      <button
        type="button"
        class="fixed inset-0 z-30 bg-black/50 md:hidden"
        aria-label="Fechar menu"
        (click)="menuAberto.set(false)"
      ></button>
    }

    <aside
      class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-black px-3 py-4 text-white transition-transform
             md:static md:translate-x-0"
      [class.-translate-x-full]="!menuAberto()"
    >
      <div class="flex items-center justify-between px-2">
        <a routerLink="/" class="flex items-center gap-2.5">
          <span
            class="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-violet-700
                   text-xs font-bold"
          >AI</span>
          <span class="text-sm font-semibold tracking-tight">AI Usage Tracker</span>
        </a>
        <app-botao
          class="md:hidden"
          variante="escuro"
          tamanho="icone"
          rotuloAcessivel="Fechar menu"
          (click)="menuAberto.set(false)"
        >
          <app-icone nome="fechar" />
        </app-botao>
      </div>

      <nav class="mt-8 flex flex-col gap-1">
        <span class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Menu</span>
        @for (item of menu; track item.rota) {
          <a
            [routerLink]="item.rota"
            routerLinkActive="!bg-white/10 !text-white"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-400 transition
                   hover:bg-white/5 hover:text-white"
            (click)="menuAberto.set(false)"
          >
            <app-icone [nome]="item.icone" />
            {{ item.rotulo }}
          </a>
        }
      </nav>

      <div class="mt-auto rounded-xl border border-white/10 bg-white/5 p-3">
        <p class="text-xs font-medium text-white">Modo simulação</p>
        <p class="mt-1 text-[11px] leading-snug text-neutral-400">
          Ainda sem backend. Os envios retornam sucesso ou erro aleatório.
        </p>
      </div>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
      <!-- Barra superior só no celular -->
      <div class="flex items-center gap-2 bg-black px-2 py-2 text-white md:hidden">
        <app-botao variante="escuro" tamanho="icone" rotuloAcessivel="Abrir menu" (click)="menuAberto.set(true)">
          <app-icone nome="menu" />
        </app-botao>
        <span class="text-sm font-semibold">AI Usage Tracker</span>
      </div>

      <main class="flex min-h-0 flex-1 flex-col overflow-hidden bg-white md:rounded-2xl">
        <ng-content />
      </main>
    </div>
  `,
})
export class EstruturaComponent {
  protected readonly menu = MENU;
  protected readonly menuAberto = signal(false);
}
