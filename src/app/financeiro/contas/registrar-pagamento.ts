import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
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
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { registrarPagamentoNaContaPagar } from '../../api/fn/financeiro/registrar-pagamento-na-conta-pagar';
import { registrarPagamentoNaContaReceber } from '../../api/fn/financeiro/registrar-pagamento-na-conta-receber';
import { PagamentoRequest } from '../../api/models/pagamento-request';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { lerValor, moeda } from '../../compartilhado/formatos';
import { FORMA_PAGAMENTO } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';

export type TipoConta = 'receber' | 'pagar';

interface Dados {
  tipo: TipoConta;
  conta: { id: string; descricao: string; saldo: number };
  /** Cliente ou fornecedor, para o título. */
  quem: string;
}

/** Mensagem depois de registrar: quitou ou quanto resta. */
export function depoisDoPagamento(tipo: TipoConta, saldo: number, pago: number): string {
  const feito = tipo === 'receber' ? 'Recebimento registrado.' : 'Pagamento registrado.';
  const resta = Math.round((saldo - pago) * 100) / 100;
  return resta > 0 ? `${feito} Restam ${moeda(resta)}.` : `${feito} A conta está paga.`;
}

const hoje = () => new Date().toLocaleDateString('sv-SE');

/** Registrar recebimento ou pagamento (D08, HU24), em docs/ux-ui/05-telas/financeiro.md §3. */
@Component({
  selector: 'app-registrar-pagamento',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <h2 mat-dialog-title>{{ verbo }} · {{ dados.conta.descricao }} · {{ dados.quem }}</h2>
      <mat-dialog-content>
        <p class="saldo">
          Saldo da conta: <strong>{{ moeda(dados.conta.saldo) }}</strong>
        </p>
        <div class="linha">
          <mat-form-field appearance="outline">
            <mat-label>{{ dados.tipo === 'receber' ? 'Valor recebido' : 'Valor pago' }}</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput formControlName="valor" inputmode="decimal" autocomplete="off" />
            <mat-error>{{ erroValor() }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Data</mat-label>
            <input matInput type="date" formControlName="data" [max]="HOJE" />
            <mat-error>{{ erroData() }}</mat-error>
          </mat-form-field>
        </div>
        <fieldset>
          <legend>Forma</legend>
          <mat-button-toggle-group formControlName="forma" hideSingleSelectionIndicator>
            @for (f of formas; track f[0]) {
              <mat-button-toggle [value]="f[0]">{{ f[1] }}</mat-button-toggle>
            }
          </mat-button-toggle-group>
        </fieldset>
        @if (aviso(); as texto) {
          <p class="erro" role="alert">{{ texto }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close type="button">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="enviando()" [attr.aria-busy]="enviando()">
          {{ enviando() ? 'Registrando…' : verbo }}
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
    .saldo {
      margin: 0 0 12px;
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
    fieldset {
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 4px;
      font-size: 0.875rem;
      color: var(--jd-texto-secundario);
    }
    .erro {
      margin: 8px 0 0;
      color: var(--jd-erro-texto);
    }
  `,
})
export class RegistrarPagamento {
  private readonly api = inject(Api);
  private readonly ref = inject<MatDialogRef<RegistrarPagamento, string>>(MatDialogRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly dados = inject<Dados>(MAT_DIALOG_DATA);

  readonly verbo = this.dados.tipo === 'receber' ? 'Registrar recebimento' : 'Registrar pagamento';
  readonly formas = Object.entries(FORMA_PAGAMENTO);
  readonly moeda = moeda;
  readonly HOJE = hoje();
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);

  // O caso mais comum (tudo, hoje) fica a um clique: valor = saldo e data = hoje.
  readonly form = this.fb.group({
    valor: [
      this.dados.conta.saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
      [Validators.required, (c: AbstractControl) => this.validarValor(c)],
    ],
    data: [this.HOJE, [Validators.required, (c: AbstractControl) => this.validarData(c)]],
    forma: this.fb.control<PagamentoRequest['forma']>('PIX'),
  });

  erroValor(): string {
    const erros = this.form.controls.valor.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required']) return 'Informe o valor.';
    if (erros['acimaDoSaldo'])
      return `O valor passa do saldo da conta (${moeda(this.dados.conta.saldo)}).`;
    return 'Informe um valor em reais maior que zero, como 1.500,00.';
  }

  erroData(): string {
    const erros = this.form.controls.data.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['futura']) return 'A data não pode ser futura.';
    return 'Informe a data.';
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
    const body: PagamentoRequest = { valor: lerValor(v.valor)!, data: v.data, forma: v.forma };
    const contaId = this.dados.conta.id;
    try {
      await (this.dados.tipo === 'receber'
        ? this.api.invoke(registrarPagamentoNaContaReceber, { contaId, body })
        : this.api.invoke(registrarPagamentoNaContaPagar, { contaId, body }));
      this.ref.close(depoisDoPagamento(this.dados.tipo, this.dados.conta.saldo, body.valor));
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
    if (valor === null || valor <= 0) return { valor: true };
    return valor > this.dados.conta.saldo ? { acimaDoSaldo: true } : null;
  }

  private validarData(c: AbstractControl): ValidationErrors | null {
    return c.value && c.value > hoje() ? { futura: true } : null;
  }
}

/** Abre o diálogo; resolve com a mensagem para o aviso, ou undefined se cancelou. */
export const abrirRegistrarPagamento = (dialog: MatDialog, dados: Dados) =>
  firstValueFrom(
    dialog
      .open<RegistrarPagamento, Dados, string>(RegistrarPagamento, {
        data: dados,
        width: '560px',
        maxWidth: '95vw',
      })
      .afterClosed(),
  );
