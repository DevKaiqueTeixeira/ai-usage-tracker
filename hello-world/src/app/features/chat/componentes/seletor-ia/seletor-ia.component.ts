import { Component, computed, input, model } from '@angular/core';

import { AiProvider } from '../../../../core/models/ai-provider.model';
import { CampoSelecaoComponent } from '../../../../shared/ui/campo-selecao/campo-selecao.component';
import { GrupoOpcoesComponent } from '../../../../shared/ui/grupo-opcoes/grupo-opcoes.component';
import { Opcao } from '../../../../shared/ui/opcao.model';

/** Escolha da ferramenta (Copilot, Devin…) e do modelo dela. */
@Component({
  selector: 'app-seletor-ia',
  imports: [CampoSelecaoComponent, GrupoOpcoesComponent],
  template: `
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
      <app-grupo-opcoes
        rotulo="Ferramenta"
        [opcoes]="opcoesFerramenta()"
        [desabilitado]="desabilitado()"
        [(valor)]="ferramentaId"
      />
      <app-campo-selecao
        class="sm:w-48"
        rotulo="Modelo"
        [opcoes]="opcoesModelo()"
        [desabilitado]="desabilitado()"
        [(valor)]="modeloId"
      />
    </div>
  `,
})
export class SeletorIaComponent {
  readonly ferramentas = input.required<AiProvider[]>();
  readonly ferramentaId = model.required<string>();
  readonly modeloId = model.required<string>();
  readonly desabilitado = input(false);

  protected readonly opcoesFerramenta = computed<Opcao[]>(() =>
    this.ferramentas().map((f) => ({ valor: f.id, rotulo: f.name })),
  );

  protected readonly opcoesModelo = computed<Opcao[]>(() => {
    const ferramenta = this.ferramentas().find((f) => f.id === this.ferramentaId());
    return (ferramenta?.models ?? []).map((m) => ({ valor: m.id, rotulo: m.name }));
  });
}
