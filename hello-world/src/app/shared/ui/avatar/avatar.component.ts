import { Component, computed, input } from '@angular/core';

export type TomAvatar = 'marca' | 'escuro' | 'claro';

const TONS: Record<TomAvatar, string> = {
  marca: 'bg-gradient-to-br from-violet-500 to-violet-700 text-white',
  escuro: 'bg-neutral-900 text-white',
  claro: 'bg-violet-100 text-violet-700',
};

/** Círculo com iniciais, usado para identificar quem fala no chat. */
@Component({
  selector: 'app-avatar',
  template: `<span [class]="classes()" aria-hidden="true">{{ iniciais() }}</span>`,
})
export class AvatarComponent {
  readonly texto = input.required<string>();
  readonly tom = input<TomAvatar>('marca');

  protected readonly iniciais = computed(() => this.texto().slice(0, 2).toUpperCase());
  protected readonly classes = computed(
    () =>
      'grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold tracking-wide ' +
      TONS[this.tom()],
  );
}
