import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize } from 'rxjs';

import { descreverErroApi } from './services/erros-api';
import { ProgramadoresService } from './services/programadores.service';
import { Programador } from './types';

/** Nome de cada campo da API, para as mensagens de erro em português. */
const NOME_DO_CAMPO: Record<string, string> = { developer_id: 'ID', name: 'Nome' };

/**
 * Tela "Cadastrar programadores": lista, cadastra, edita e exclui (CRUD em /developers).
 * Visual: html/pagina-programadores.html  |  Estilos: css/cadastro.css
 */
@Component({
  selector: 'app-pagina-programadores',
  templateUrl: '../html/pagina-programadores.html',
})
export class PaginaProgramadores {
  private readonly servico = inject(ProgramadoresService);
  private readonly destroyRef = inject(DestroyRef);

  // ---------- Lista ----------
  protected readonly estado = signal<'carregando' | 'erro' | 'pronto'>('carregando');
  protected readonly programadores = signal<Programador[]>([]);
  protected readonly mensagemErro = signal('');

  // ---------- Formulário (serve para cadastrar e para editar) ----------
  protected readonly id = signal('');
  protected readonly nome = signal('');
  /** ID de quem está sendo editado; null = cadastrando um novo. */
  protected readonly editando = signal<string | null>(null);
  protected readonly salvando = signal(false);
  /** Erros devolvidos pela API, já em português ("ID: é obrigatório"). */
  protected readonly errosFormulario = signal<string[]>([]);
  /** Confirmação depois de salvar ou excluir. */
  protected readonly aviso = signal('');

  protected readonly podeSalvar = computed(
    () => !this.salvando() && this.nome().trim() !== '' && (this.editando() !== null || this.id().trim() !== ''),
  );

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.estado.set('carregando');
    this.servico
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.programadores.set(lista);
          this.estado.set('pronto');
        },
        error: (erro: HttpErrorResponse) => {
          this.mensagemErro.set(descreverErroApi(erro));
          this.estado.set('erro');
        },
      });
  }

  /** Cadastra (POST) ou salva a edição (PUT), conforme o modo do formulário. */
  protected salvar(evento: Event): void {
    evento.preventDefault();
    if (!this.podeSalvar()) return;

    const idEditado = this.editando();
    const pedido: Observable<Programador> =
      idEditado === null
        ? this.servico.cadastrar({ developer_id: this.id().trim(), name: this.nome().trim() })
        : this.servico.editar(idEditado, this.nome().trim());

    this.salvando.set(true);
    this.errosFormulario.set([]);
    this.aviso.set('');
    pedido
      .pipe(
        finalize(() => this.salvando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (salvo) => {
          this.programadores.update((lista) =>
            ordenarPorNome([...lista.filter((p) => p.developer_id !== salvo.developer_id), salvo]),
          );
          this.aviso.set(idEditado === null ? `${salvo.name} foi cadastrado.` : `${salvo.name} foi atualizado.`);
          this.limparFormulario();
        },
        error: (erro: HttpErrorResponse) => this.errosFormulario.set(errosEmPortugues(erro)),
      });
  }

  protected editar(programador: Programador): void {
    this.editando.set(programador.developer_id);
    this.id.set(programador.developer_id);
    this.nome.set(programador.name);
    this.errosFormulario.set([]);
    this.aviso.set('');
  }

  protected cancelar(): void {
    this.limparFormulario();
    this.errosFormulario.set([]);
  }

  protected excluir(programador: Programador): void {
    const confirmou = window.confirm(
      `Excluir ${programador.name} (${programador.developer_id})?\nOs eventos e logs dessa pessoa continuam guardados.`,
    );
    if (!confirmou) return;

    this.aviso.set('');
    this.servico
      .excluir(programador.developer_id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.programadores.update((lista) => lista.filter((p) => p.developer_id !== programador.developer_id));
          if (this.editando() === programador.developer_id) this.limparFormulario();
          this.aviso.set(`${programador.name} foi excluído.`);
        },
        error: (erro: HttpErrorResponse) => this.errosFormulario.set(errosEmPortugues(erro)),
      });
  }

  private limparFormulario(): void {
    this.editando.set(null);
    this.id.set('');
    this.nome.set('');
  }
}

function ordenarPorNome(lista: Programador[]): Programador[] {
  return lista.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** Converte os erros da API ({ errors: [{ field, message }] }) em frases para o formulário. */
function errosEmPortugues(erro: HttpErrorResponse): string[] {
  const erros: { field: string; message: string }[] | undefined = erro.error?.errors;
  if (erros?.length) return erros.map((e) => `${NOME_DO_CAMPO[e.field] ?? e.field}: ${e.message}.`);
  if (erro.status === 404) return ['Esse programador não existe mais. Atualize a lista.'];
  return [descreverErroApi(erro)];
}
