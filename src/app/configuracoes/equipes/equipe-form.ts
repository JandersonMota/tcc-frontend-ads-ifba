import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Api } from '../../api/api';
import { alterarEquipe } from '../../api/fn/equipes/alterar-equipe';
import { criarEquipe } from '../../api/fn/equipes/criar-equipe';
import { definirMembros } from '../../api/fn/equipes/definir-membros';
import { EquipeResponse } from '../../api/models/equipe-response';
import { Membro } from '../../api/models/membro';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

export interface DadosEquipeForm {
  equipe?: EquipeResponse;
  /** Usuários ativos; vazio quando a pessoa não pode listar usuários. */
  usuarios: Membro[];
}

/** Quem aparece no seletor: os ativos e os membros atuais (mesmo desativados, para não sumirem). */
export function candidatos(usuarios: Membro[], membros: Membro[]): Membro[] {
  const porId = new Map([...membros, ...usuarios.filter((u) => u.ativo)].map((u) => [u.id, u]));
  return [...porId.values()].sort((a, b) => a.nome.localeCompare(b.nome));
}

/**
 * Nova equipe ou edição (T36, HU28). Salva e devolve a equipe. Na edição, nome e descrição exigem
 * EQUIPE_EDITAR e os membros, EQUIPE_MEMBROS_DEFINIR; o que a pessoa não pode mudar fica desabilitado.
 */
@Component({
  selector: 'app-equipe-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ dados.equipe ? 'Editar equipe' : 'Nova equipe' }}</h2>
      <mat-dialog-content>
        @if (erro()) {
          <p class="alerta" role="alert">{{ erro() }}</p>
        }
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="nome" maxlength="100" cdkFocusInitial />
          <mat-error>{{ mensagem('nome') }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Descrição (opcional)</mat-label>
          <textarea matInput formControlName="descricao" maxlength="500" rows="2"></textarea>
          <mat-error>{{ mensagem('descricao') }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Membros</mat-label>
          <mat-select formControlName="membroIds" multiple>
            @for (u of opcoes; track u.id) {
              <mat-option [value]="u.id">
                {{ u.nome }}{{ u.ativo ? '' : ' (desativado)' }}
              </mat-option>
            }
          </mat-select>
          <mat-hint>{{
            dados.usuarios.length
              ? 'Só usuários ativos podem entrar.'
              : 'Para acrescentar membros, é preciso poder ver os usuários.'
          }}</mat-hint>
        </mat-form-field>
        <p class="secundario">
          Atividades delegadas a uma equipe ficam numa fila que qualquer membro pode assumir.
        </p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="salvando()">
          {{ salvando() ? 'Salvando…' : dados.equipe ? 'Salvar' : 'Criar equipe' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    .secundario {
      color: var(--jd-texto-secundario);
    }
    .alerta {
      color: var(--jd-erro);
    }
  `,
})
export class EquipeForm {
  readonly dados = inject<DadosEquipeForm>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<EquipeForm, EquipeResponse>);
  private readonly api = inject(Api);
  private readonly sessao = inject(Sessao);
  private readonly editaDados = !this.dados.equipe || this.sessao.pode('EQUIPE_EDITAR');
  private readonly defineMembros = !this.dados.equipe || this.sessao.pode('EQUIPE_MEMBROS_DEFINIR');

  readonly opcoes = candidatos(this.dados.usuarios, this.dados.equipe?.membros ?? []);
  readonly form = inject(NonNullableFormBuilder).group({
    nome: [
      { value: this.dados.equipe?.nome ?? '', disabled: !this.editaDados },
      [Validators.required, Validators.pattern(/\S/)],
    ],
    descricao: [{ value: this.dados.equipe?.descricao ?? '', disabled: !this.editaDados }],
    membroIds: [
      { value: this.dados.equipe?.membros.map((m) => m.id) ?? [], disabled: !this.defineMembros },
    ],
  });
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);

  mensagem(campo: 'nome' | 'descricao'): string {
    const c = this.form.controls[campo];
    if (c.hasError('servidor')) return c.getError('servidor');
    return campo === 'nome' ? 'Informe o nome da equipe.' : '';
  }

  async salvar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.erro.set(null);
    this.salvando.set(true);
    const { nome, descricao, membroIds } = this.form.getRawValue();
    const texto = descricao.trim() || undefined;
    const equipe = this.dados.equipe;
    try {
      let salva: EquipeResponse;
      if (!equipe) {
        salva = await this.api.invoke(criarEquipe, {
          body: { nome: nome.trim(), descricao: texto, membroIds },
        });
      } else {
        salva = equipe;
        if (this.editaDados) {
          salva = await this.api.invoke(alterarEquipe, {
            id: equipe.id,
            body: { nome: nome.trim(), descricao: texto },
          });
        }
        const antes = equipe.membros
          .map((m) => m.id)
          .sort()
          .join();
        if (this.defineMembros && antes !== [...membroIds].sort().join()) {
          salva = await this.api.invoke(definirMembros, { id: equipe.id, body: { membroIds } });
        }
      }
      this.ref.close(salva);
    } catch (erro) {
      const problema = lerProblema(erro);
      if (problema.codigo === 'equipe-ja-existe') {
        this.form.controls.nome.setErrors({ servidor: 'Já existe uma equipe com este nome.' });
      } else if (!aplicarErrosNoFormulario(this.form, problema.campos)) {
        this.erro.set(
          problema.status === 0 || problema.status >= 500
            ? ERRO_DE_REDE
            : (problema.detail ?? ERRO_DE_REDE),
        );
      }
    } finally {
      this.salvando.set(false);
    }
  }
}
