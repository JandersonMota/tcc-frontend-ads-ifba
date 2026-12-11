import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { alterarDespesa } from '../../api/fn/financeiro/alterar-despesa';
import { alterarReceita } from '../../api/fn/financeiro/alterar-receita';
import { registrarDespesa } from '../../api/fn/financeiro/registrar-despesa';
import { registrarReceita } from '../../api/fn/financeiro/registrar-receita';
import { LancamentoRequest } from '../../api/models/lancamento-request';
import { LancamentoResponse } from '../../api/models/lancamento-response';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { lerValor } from '../../compartilhado/formatos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';

export type TipoLancamento = 'RECEITA' | 'DESPESA';

interface Dados {
  tipo: TipoLancamento;
  /** Na edição. */
  lancamento?: LancamentoResponse;
  categorias: { id: string; nome: string }[];
  centros: { id: string; nome: string }[];
}

const hoje = () => new Date().toLocaleDateString('sv-SE');

/** Lançar ou editar receita ou despesa avulsa (T29, HU25), em docs/ux-ui/05-telas/financeiro.md §5. */
@Component({
  selector: 'app-lancamento',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <h2 mat-dialog-title>{{ titulo }}</h2>
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Descrição</mat-label>
          <input matInput formControlName="descricao" />
          <mat-error>{{ erro('descricao') }}</mat-error>
        </mat-form-field>
        <div class="linha">
          <mat-form-field appearance="outline">
            <mat-label>Valor</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput formControlName="valor" inputmode="decimal" autocomplete="off" />
            <mat-error>{{ erro('valor') }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Data</mat-label>
            <input matInput type="date" formControlName="data" [max]="HOJE" />
            <mat-error>{{ erro('data') }}</mat-error>
          </mat-form-field>
        </div>
        <div class="linha">
          <mat-form-field appearance="outline">
            <mat-label>Categoria (opcional)</mat-label>
            <mat-select formControlName="categoria">
              <mat-option value="">Sem categoria</mat-option>
              @for (c of dados.categorias; track c.id) {
                <mat-option [value]="c.id">{{ c.nome }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Centro de custo (opcional)</mat-label>
            <mat-select formControlName="centro">
              <mat-option value="">Sem centro de custo</mat-option>
              @for (c of dados.centros; track c.id) {
                <mat-option [value]="c.id">{{ c.nome }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        @if (aviso(); as texto) {
          <p class="erro" role="alert">{{ texto }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close type="button">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="enviando()" [attr.aria-busy]="enviando()">
          {{ enviando() ? 'Salvando…' : dados.lancamento ? 'Salvar alterações' : 'Lançar' }}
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
    .linha {
      display: flex;
      flex-wrap: wrap;
      gap: 0 16px;
    }
    .linha > * {
      flex: 1 1 180px;
    }
    input[formControlName='valor'] {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .erro {
      margin: 8px 0 0;
      color: var(--jd-erro-texto);
    }
  `,
})
export class Lancamento {
  private readonly api = inject(Api);
  private readonly ref = inject<MatDialogRef<Lancamento, string>>(MatDialogRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly dados = inject<Dados>(MAT_DIALOG_DATA);

  private readonly receita = this.dados.tipo === 'RECEITA';
  readonly titulo = `${this.dados.lancamento ? 'Editar' : 'Lançar'} ${this.receita ? 'receita' : 'despesa'}`;
  readonly HOJE = hoje();
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);

  readonly form = this.fb.group({
    descricao: [
      this.dados.lancamento?.descricao ?? '',
      [Validators.required, Validators.maxLength(500)],
    ],
    valor: [
      this.dados.lancamento?.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) ?? '',
      [Validators.required, (c: AbstractControl) => this.validarValor(c)],
    ],
    data: [
      this.dados.lancamento?.data ?? this.HOJE,
      [Validators.required, (c: AbstractControl) => this.validarData(c)],
    ],
    categoria: [this.dados.lancamento?.categoriaId ?? ''],
    centro: [this.dados.lancamento?.centroCustoId ?? ''],
  });

  erro(campo: 'descricao' | 'valor' | 'data'): string {
    const erros = this.form.controls[campo].errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required'])
      return {
        descricao: 'Informe a descrição.',
        valor: 'Informe o valor.',
        data: 'Informe a data.',
      }[campo];
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    if (erros['futura']) return 'A data não pode ser futura.';
    return 'Informe um valor em reais maior que zero, como 350,00.';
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
    const body: LancamentoRequest = {
      descricao: v.descricao.trim(),
      valor: lerValor(v.valor)!,
      data: v.data,
      categoriaId: v.categoria || undefined,
      centroCustoId: v.centro || undefined,
    };
    const id = this.dados.lancamento?.id;
    try {
      if (this.receita)
        await (id
          ? this.api.invoke(alterarReceita, { id, body })
          : this.api.invoke(registrarReceita, { body }));
      else
        await (id
          ? this.api.invoke(alterarDespesa, { id, body })
          : this.api.invoke(registrarDespesa, { body }));
      this.ref.close(
        id ? 'Alterações salvas.' : this.receita ? 'Receita lançada.' : 'Despesa lançada.',
      );
    } catch (erro) {
      const problema = lerProblema(erro);
      if (
        problema.codigo !== 'dados-invalidos' ||
        !aplicarErrosNoFormulario(this.form, problema.campos)
      )
        this.aviso.set(
          problema.status === 0 || problema.status >= 500
            ? ERRO_DE_REDE
            : (problema.detail ?? ERRO_DE_REDE),
        );
    } finally {
      this.enviando.set(false);
    }
  }

  private validarValor(c: AbstractControl): ValidationErrors | null {
    if (!String(c.value ?? '').trim()) return null;
    const valor = lerValor(c.value);
    return valor === null || valor <= 0 ? { valor: true } : null;
  }

  private validarData(c: AbstractControl): ValidationErrors | null {
    return c.value && c.value > this.HOJE ? { futura: true } : null;
  }
}

/** Abre o diálogo; devolve a mensagem de sucesso ou undefined se cancelou. */
export function abrirLancamento(dialog: MatDialog, dados: Dados): Promise<string | undefined> {
  return firstValueFrom(
    dialog
      .open<Lancamento, Dados, string>(Lancamento, { data: dados, width: '560px' })
      .afterClosed(),
  );
}
