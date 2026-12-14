import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { Api } from '../../api/api';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { cancelarContaPagar } from '../../api/fn/financeiro/cancelar-conta-pagar';
import { cancelarContaReceber } from '../../api/fn/financeiro/cancelar-conta-receber';
import { excluirContaPagar } from '../../api/fn/financeiro/excluir-conta-pagar';
import { excluirContaReceber } from '../../api/fn/financeiro/excluir-conta-receber';
import { excluirParcelamentoPagar } from '../../api/fn/financeiro/excluir-parcelamento-pagar';
import { excluirParcelamentoReceber } from '../../api/fn/financeiro/excluir-parcelamento-receber';
import { listarContaPagar } from '../../api/fn/financeiro/listar-conta-pagar';
import { listarContaReceber } from '../../api/fn/financeiro/listar-conta-receber';
import { ContaPagarResponse } from '../../api/models/conta-pagar-response';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { moeda } from '../../compartilhado/formatos';
import { STATUS_CONTA } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { AbasDoFinanceiro } from '../abas';
import { TipoConta, abrirRegistrarPagamento } from './registrar-pagamento';
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

type Status = ContaReceberResponse['status'];
type Conta = ContaReceberResponse | ContaPagarResponse;
export type Filtro = 'abertas' | 'atrasadas' | 'pagas' | 'canceladas' | 'todas';
type Periodo = 'mes' | 'todos';

const FILTROS: Filtro[] = ['abertas', 'atrasadas', 'pagas', 'canceladas', 'todas'];
const STATUS: Record<Filtro, Status[] | undefined> = {
  abertas: ['ABERTA', 'ATRASADA'],
  atrasadas: ['ATRASADA'],
  pagas: ['PAGA'],
  canceladas: ['CANCELADA'],
  todas: undefined,
};
// shortcut: uma página de 200 e os totais somados nela; paginar e pedir os totais à API quando passar disso.
const TAMANHO = 200;

/** Aceita ?status=ATRASADA (o link do painel) além dos filtros da própria tela. */
export function lerFiltro(valor: string | undefined): Filtro {
  const v = valor?.toLowerCase();
  if (v === 'atrasada') return 'atrasadas';
  return FILTROS.includes(v as Filtro) ? (v as Filtro) : 'abertas';
}

/** Último dia do mês de `hoje` (aaaa-mm-dd). */
export function fimDoMes(hoje: string): string {
  const [a, m] = hoje.split('-').map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}

/** "Em aberto" soma o saldo das abertas e atrasadas; "Atrasado", só o das atrasadas. */
export function totais(contas: Conta[]): { emAberto: number; atrasado: number } {
  const soma = (status: Status[]) =>
    Math.round(
      contas.filter((c) => status.includes(c.status)).reduce((t, c) => t + c.saldo, 0) * 100,
    ) / 100;
  return { emAberto: soma(['ABERTA', 'ATRASADA']), atrasado: soma(['ATRASADA']) };
}

/** Contas a receber e a pagar (T20/T22, HU23 e HU24), em docs/ux-ui/05-telas/financeiro.md §3. */
@Component({
  selector: 'app-contas',
  imports: [
    DicaDeAtalho,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    AbasDoFinanceiro,
  ],
  templateUrl: './contas.html',
  styleUrl: './contas.scss',
})
export class Contas {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  /** Dos dados da rota: /financeiro/a-receber ou /financeiro/a-pagar. */
  readonly tipo = input<TipoConta>('receber');
  readonly status = input<Filtro, string | undefined>('abertas', { transform: lerFiltro });
  /** "mes": vencidas e as que vencem até o fim do mês (as atrasadas de meses anteriores entram). */
  readonly periodo = input<Periodo, string | undefined>('mes', {
    transform: (v) => (v === 'todos' ? 'todos' : 'mes'),
  });
  /** Só "a pagar": a API busca por fornecedor e descrição. */
  readonly busca = input<string>('');

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly contas = signal<Conta[] | null>(null);
  readonly total = signal(0);
  readonly clientes = signal<Record<string, string>>({});
  readonly campoBusca = new FormControl('', { nonNullable: true });
  readonly HOJE = new Date().toLocaleDateString('sv-SE');
  readonly STATUS_CONTA = STATUS_CONTA;
  readonly moeda = moeda;

  readonly totais = computed(() => totais(this.contas() ?? []));
  readonly receber = computed(() => this.tipo() === 'receber');
  private pedido = 0;

  constructor() {
    effect(() => {
      const filtros = [this.tipo(), this.status(), this.periodo(), this.busca()] as const;
      untracked(() => {
        this.campoBusca.setValue(filtros[3] ?? '', { emitEvent: false });
        void this.carregar();
      });
    });
    this.campoBusca.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => this.filtrar({ busca: busca.trim() || null }));
    if (this.sessao.pode('CLIENTE_VISUALIZAR')) void this.carregarClientes();
  }

  async carregar(): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    const filtro = {
      status: STATUS[this.status()],
      vencimentoAte: this.periodo() === 'mes' ? fimDoMes(this.HOJE) : undefined,
      size: TAMANHO,
    };
    try {
      const pagina = this.receber()
        ? await this.api.invoke(listarContaReceber, filtro)
        : await this.api.invoke(listarContaPagar, { ...filtro, busca: this.busca() || undefined });
      if (pedido !== this.pedido) return;
      this.contas.set(pagina.content);
      this.total.set(pagina.page?.totalElements ?? pagina.content.length);
      this.estado.set('pronto');
    } catch (erro) {
      if (pedido === this.pedido)
        this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  filtrar(params: { status?: Filtro; periodo?: Periodo; busca?: string | null }): void {
    this.router.navigate([], {
      queryParams: {
        ...params,
        ...(params.status ? { status: params.status === 'abertas' ? null : params.status } : {}),
        ...(params.periodo ? { periodo: params.periodo === 'mes' ? null : params.periodo } : {}),
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  quem(conta: Conta): string {
    return 'fornecedor' in conta
      ? conta.fornecedor
      : (this.clientes()[conta.clienteId] ?? 'Cliente');
  }

  emAberto(conta: Conta): boolean {
    return conta.status === 'ABERTA' || conta.status === 'ATRASADA';
  }

  async registrar(conta: Conta): Promise<void> {
    const mensagem = await abrirRegistrarPagamento(this.dialog, {
      tipo: this.tipo(),
      conta,
      quem: this.quem(conta),
    });
    if (!mensagem) return;
    this.avisos.open(mensagem, undefined, { duration: 5000 });
    await this.carregar();
  }

  async cancelar(conta: Conta): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Cancelar a conta "${conta.descricao}"?`,
      consequencia: this.receber()
        ? 'Ela sai dos totais em aberto e da soma do honorário. Os recebimentos já registrados continuam.'
        : 'Ela sai dos totais em aberto. Os pagamentos já registrados continuam.',
      rotuloConfirmar: 'Cancelar conta',
    });
    if (resposta !== 'confirmar') return;
    await this.executar(
      () =>
        this.receber()
          ? this.api.invoke(cancelarContaReceber, { id: conta.id })
          : this.api.invoke(cancelarContaPagar, { id: conta.id }),
      'Conta cancelada.',
    );
  }

  /** Parcela só sai com o parcelamento inteiro (HU31); conta com pagamento não sai (o menu oferece cancelar). */
  async excluir(conta: Conta): Promise<void> {
    const parcelamento = conta.parcelamentoId;
    const resposta = await confirmar(
      this.dialog,
      parcelamento
        ? {
            titulo: `Excluir o parcelamento de "${conta.descricao}"?`,
            consequencia: `Uma parcela não pode ser excluída sozinha. Todas as parcelas serão apagadas de vez, inclusive as canceladas, e só é possível se nenhuma tiver ${this.receber() ? 'recebimento' : 'pagamento'}.`,
            rotuloConfirmar: 'Excluir parcelamento',
          }
        : {
            titulo: `Excluir a conta "${conta.descricao}"?`,
            consequencia: 'A conta será apagada de vez. Isso não pode ser desfeito.',
            rotuloConfirmar: 'Excluir conta',
          },
    );
    if (resposta !== 'confirmar') return;
    await this.executar(
      () => {
        if (parcelamento)
          return this.receber()
            ? this.api.invoke(excluirParcelamentoReceber, { id: parcelamento })
            : this.api.invoke(excluirParcelamentoPagar, { id: parcelamento });
        return this.receber()
          ? this.api.invoke(excluirContaReceber, { id: conta.id })
          : this.api.invoke(excluirContaPagar, { id: conta.id });
      },
      parcelamento ? 'Parcelamento excluído.' : 'Conta excluída.',
    );
  }

  private async executar(acao: () => Promise<unknown>, mensagem: string): Promise<void> {
    try {
      await acao();
      this.avisos.open(mensagem, undefined, { duration: 5000 });
      await this.carregar();
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      this.avisos.open(
        status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
        undefined,
        { duration: 6000 },
      );
    }
  }

  private async carregarClientes(): Promise<void> {
    try {
      // shortcut: até 200 clientes, para o nome na coluna; a API de contas só traz o id.
      const pagina = await this.api.invoke(listarCliente, { situacao: 'TODOS', size: 200 });
      this.clientes.set(Object.fromEntries(pagina.content.map((c) => [c.id, c.nome])));
    } catch {
      // Sem os nomes, a coluna mostra "Cliente".
    }
  }
}
