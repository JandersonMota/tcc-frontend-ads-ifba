import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { listarMovimentacao } from '../../api/fn/movimentacoes-do-processo/listar-movimentacao';
import { registrarMovimentacao } from '../../api/fn/movimentacoes-do-processo/registrar-movimentacao';
import { removerMovimentacao } from '../../api/fn/movimentacoes-do-processo/remover-movimentacao';
import { MovimentacaoResponse } from '../../api/models/movimentacao-response';
import { PagedModelMovimentacaoResponse } from '../../api/models/paged-model-movimentacao-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { rascunho } from '../../compartilhado/rascunho';

const hoje = () => new Date().toLocaleDateString('sv-SE');
// shortcut: só as 50 mais recentes; paginar quando um processo passar disso.
const TAMANHO = 50;
const MAXIMO = 2000;

/** Aba Movimentações (HU16): linha do tempo, da mais recente para a mais antiga (processos.md §3). */
@Component({
  selector: 'app-movimentacoes',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './movimentacoes.html',
  styleUrl: './movimentacoes.scss',
})
export class Movimentacoes {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly processoId = input.required<string>();
  /** Só processos ativos recebem movimentações (`processo-nao-ativo`). */
  readonly ativo = input.required<boolean>();
  readonly podeEditar = input(false);
  /** id do usuário → nome, para "registrada por". */
  readonly nomes = input<Record<string, string>>({});
  readonly reativar = output();

  readonly movimentacoes = signal<PagedModelMovimentacaoResponse | null>(null);
  readonly erro = signal(false);
  readonly registrando = signal(false);
  readonly enviando = signal(false);
  readonly HOJE = hoje();
  readonly MAXIMO = MAXIMO;

  readonly form = this.fb.group({
    data: [hoje(), Validators.required],
    descricao: ['', [Validators.required, Validators.maxLength(MAXIMO)]],
  });

  private readonly guardado = rascunho(this.form, 'movimentacao');

  constructor() {
    // Texto de antes do fim da sessão: o formulário já abre com ele.
    if (this.guardado.restaurar()) this.registrando.set(true);
    effect(() => {
      this.processoId();
      untracked(() => this.carregar());
    });
  }

  async carregar(): Promise<void> {
    this.erro.set(false);
    try {
      this.movimentacoes.set(
        await this.api.invoke(listarMovimentacao, {
          id: this.processoId(),
          size: TAMANHO,
          sort: ['data,desc', 'registradaEm,desc'],
        }),
      );
    } catch {
      this.erro.set(true);
    }
  }

  abrirFormulario(): void {
    this.form.reset({ data: hoje(), descricao: '' });
    this.guardado.restaurar(false);
    this.registrando.set(true);
  }

  /** Cancelar descarta o texto de propósito: o rascunho vai junto. */
  cancelar(): void {
    this.guardado.limpar();
    this.registrando.set(false);
  }

  erroDoCampo(campo: 'data' | 'descricao'): string {
    const erros = this.form.controls[campo].errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required']) return campo === 'data' ? 'Informe a data.' : 'Descreva a movimentação.';
    if (erros['futura']) return 'A data não pode estar no futuro.';
    if (erros['maxlength']) return `Use até ${MAXIMO} caracteres.`;
    return '';
  }

  async registrar(): Promise<void> {
    if (this.enviando()) return;
    const { data, descricao } = this.form.getRawValue();
    if (data > hoje()) this.form.controls.data.setErrors({ futura: true });
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    try {
      await this.api.invoke(registrarMovimentacao, {
        id: this.processoId(),
        body: { data, descricao: descricao.trim() },
      });
      this.registrando.set(false);
      this.guardado.limpar();
      this.avisos.open('Movimentação registrada.', undefined, { duration: 5000 });
      await this.carregar();
    } catch (erro) {
      const problema = lerProblema(erro);
      if (!(
        problema.codigo === 'dados-invalidos' &&
        aplicarErrosNoFormulario(this.form, problema.campos)
      ))
        this.avisarErro(problema.status, problema.detail);
    } finally {
      this.enviando.set(false);
    }
  }

  async remover(movimentacao: MovimentacaoResponse): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: 'Remover esta movimentação?',
      consequencia: 'Ela sai da linha do tempo de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Remover movimentação',
    });
    if (resposta !== 'confirmar') return;
    try {
      await this.api.invoke(removerMovimentacao, {
        id: this.processoId(),
        movimentacaoId: movimentacao.id,
      });
      this.avisos.open('Movimentação removida.', undefined, { duration: 5000 });
      await this.carregar();
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      this.avisarErro(status, detail);
    }
  }

  private avisarErro(status: number, detail?: string): void {
    this.avisos.open(
      status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
      undefined,
      {
        duration: 5000,
      },
    );
  }
}
