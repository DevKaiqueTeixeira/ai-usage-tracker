import { Component, input, model } from '@angular/core';

import { AI_PROVIDERS, EFFORT_LEVELS } from '../../../../core/data/ai-providers';
import { EffortLevelId } from '../../../../core/models/ai-provider.model';
import { GrupoOpcoesComponent } from '../../../../shared/ui/grupo-opcoes/grupo-opcoes.component';
import { Opcao } from '../../../../shared/ui/opcao.model';

/** Escolha da IA (GPT, Claude, Devin, Gemini) e do nível dela (baixo, médio, alto). */
@Component({
  selector: 'app-seletor-ia',
  imports: [GrupoOpcoesComponent],
  host: { class: 'flex flex-wrap items-center gap-2' },
  template: `
    <app-grupo-opcoes
      rotulo="IA"
      [opcoes]="opcoesIa"
      [desabilitado]="desabilitado()"
      [(valor)]="iaId"
    />
    <app-grupo-opcoes
      rotulo="Nível"
      [opcoes]="opcoesNivel"
      [desabilitado]="desabilitado()"
      [valor]="nivel()"
      (valorChange)="nivel.set($any($event))"
    />
  `,
})
export class SeletorIaComponent {
  readonly iaId = model.required<string>();
  readonly nivel = model.required<EffortLevelId>();
  readonly desabilitado = input(false);

  protected readonly opcoesIa: Opcao[] = AI_PROVIDERS.map((p) => ({ valor: p.id, rotulo: p.name }));
  protected readonly opcoesNivel: Opcao[] = EFFORT_LEVELS.map((l) => ({ valor: l.id, rotulo: l.name }));
}
