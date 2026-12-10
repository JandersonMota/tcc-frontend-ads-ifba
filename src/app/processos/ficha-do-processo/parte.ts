import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { adicionarParte } from '../../api/fn/envolvidos-do-processo/adicionar-parte';
import { alterarParte } from '../../api/fn/envolvidos-do-processo/alterar-parte';
import { ParteRequest } from '../../api/models/parte-request';
import { ParteResponse } from '../../api/models/parte-response';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { documentoValidator, semPontuacao } from '../../compartilhado/validadores';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';

/** O termo técnico e o leigo juntos, porque estagiários confundem os dois (processos.md, aba Envolvidos). */
export const POLOS = [
  { polo: 'ATIVO', rotulo: 'Polo ativo — autor' },
  { polo: 'PASSIVO', rotulo: 'Polo passivo — réu' },
  { polo: 'TERCEIRO', rotulo: 'Terceiros' },
] as const;

interface Dados {
  processoId: string;
  /** Ao editar. */
  parte?: ParteResponse;
}

/** Diálogo de parte do processo (D05): polo, tipo, nome e documento opcional. */
@Component({
  selector: 'app-dialogo-parte',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <h2 mat-dialog-title>{{ dados.parte ? 'Editar parte' : 'Adicionar parte' }}</h2>
      <mat-dialog-content>
        <fieldset>
          <legend>Polo</legend>
          <mat-radio-group formControlName="polo" class="polos">
            @for (p of POLOS; track p.polo) {
              <mat-radio-button [value]="p.polo">{{ p.rotulo }}</mat-radio-button>
            }
          </mat-radio-group>
          @if (form.controls.polo.invalid && form.controls.polo.touched) {
            <p class="erro" role="alert">Escolha o polo.</p>
          }
        </fieldset>
        <fieldset>
          <legend>Tipo</legend>
          <mat-button-toggle-group formControlName="tipoPessoa" hideSingleSelectionIndicator>
            <mat-button-toggle value="PF">Pessoa física</mat-button-toggle>
            <mat-button-toggle value="PJ">Pessoa jurídica</mat-button-toggle>
          </mat-button-toggle-group>
        </fieldset>
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="nome" />
          <mat-error>{{ erro('nome') }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label
            >{{ form.controls.tipoPessoa.value === 'PF' ? 'CPF' : 'CNPJ' }} (opcional)</mat-label
          >
          <input matInput formControlName="documento" inputmode="text" autocomplete="off" />
          <mat-error>{{ erro('documento') }}</mat-error>
        </mat-form-field>
        @if (aviso(); as texto) {
          <p class="erro" role="alert">{{ texto }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close type="button">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="enviando()" [attr.aria-busy]="enviando()">
          {{ enviando() ? 'Salvando…' : dados.parte ? 'Salvar' : 'Adicionar parte' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-dialog-content {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    fieldset {
      margin: 0 0 16px;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 4px;
      font-size: 0.875rem;
      color: var(--jd-texto-secundario);
    }
    .polos {
      display: flex;
      flex-direction: column;
    }
    .erro {
      margin: 0;
      color: var(--jd-erro-texto);
    }
  `,
})
export class DialogoParte {
  private readonly api = inject(Api);
  private readonly ref = inject<MatDialogRef<DialogoParte, ParteResponse>>(MatDialogRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly dados = inject<Dados>(MAT_DIALOG_DATA);
  readonly POLOS = POLOS;

  private readonly tipoPessoa = this.fb.control<'PF' | 'PJ'>(this.dados.parte?.tipoPessoa ?? 'PF');
  readonly form = this.fb.group({
    polo: this.fb.control<ParteRequest['polo'] | ''>(
      this.dados.parte?.polo ?? '',
      Validators.required,
    ),
    tipoPessoa: this.tipoPessoa,
    nome: [this.dados.parte?.nome ?? '', [Validators.required, Validators.maxLength(200)]],
    documento: [
      this.dados.parte?.documento ?? '',
      [Validators.maxLength(20), documentoValidator(() => this.tipoPessoa.value)],
    ],
  });
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);

  constructor() {
    // Trocar PF/PJ muda a regra do documento.
    this.form.controls.tipoPessoa.valueChanges.subscribe(() =>
      this.form.controls.documento.updateValueAndValidity(),
    );
  }

  erro(campo: 'nome' | 'documento'): string {
    const erros = this.form.controls[campo].errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required']) return 'Informe o nome.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    if (erros['documento'])
      return this.form.controls.tipoPessoa.value === 'PF' ? 'CPF inválido.' : 'CNPJ inválido.';
    return '';
  }

  async enviar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.aviso.set(null);
    const v = this.form.getRawValue();
    const body: ParteRequest = {
      polo: v.polo as ParteRequest['polo'],
      tipoPessoa: v.tipoPessoa,
      nome: v.nome.trim(),
      documento: semPontuacao(v.documento) || undefined,
    };
    const { processoId: id, parte } = this.dados;
    try {
      this.ref.close(
        parte
          ? await this.api.invoke(alterarParte, { id, parteId: parte.id, body })
          : await this.api.invoke(adicionarParte, { id, body }),
      );
    } catch (erro) {
      const problema = lerProblema(erro);
      if (problema.codigo === 'documento-da-parte-repetido') {
        this.form.controls.documento.setErrors({ servidor: 'Esta parte já está no processo.' });
        this.form.controls.documento.markAsTouched();
      } else if (
        problema.codigo !== 'dados-invalidos' ||
        !aplicarErrosNoFormulario(this.form, problema.campos)
      ) {
        this.aviso.set(
          problema.status === 0 || problema.status >= 500
            ? ERRO_DE_REDE
            : (problema.detail ?? ERRO_DE_REDE),
        );
      }
    } finally {
      this.enviando.set(false);
    }
  }
}

/** Abre o diálogo; resolve com a parte salva ou undefined se cancelou. */
export const abrirParte = (dialog: MatDialog, dados: Dados) =>
  firstValueFrom(
    dialog
      .open<DialogoParte, Dados, ParteResponse>(DialogoParte, {
        data: dados,
        width: '520px',
        maxWidth: '95vw',
      })
      .afterClosed(),
  );
