import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { buscarCliente } from '../../api/fn/clientes/buscar-cliente';
import { buscarContaPagar } from '../../api/fn/financeiro/buscar-conta-pagar';
import { buscarContaReceber } from '../../api/fn/financeiro/buscar-conta-receber';
import { buscarHonorario } from '../../api/fn/financeiro/buscar-honorario';
import { buscarParcelamentoPagar } from '../../api/fn/financeiro/buscar-parcelamento-pagar';
import { buscarParcelamentoReceber } from '../../api/fn/financeiro/buscar-parcelamento-receber';
import { cancelarContaPagar } from '../../api/fn/financeiro/cancelar-conta-pagar';
import { cancelarContaReceber } from '../../api/fn/financeiro/cancelar-conta-receber';
import { estornarPagamentoDaContaPagar } from '../../api/fn/financeiro/estornar-pagamento-da-conta-pagar';
import { estornarPagamentoDaContaReceber } from '../../api/fn/financeiro/estornar-pagamento-da-conta-receber';
import { listarCategoria } from '../../api/fn/financeiro/listar-categoria';
import { listarCentroCusto } from '../../api/fn/financeiro/listar-centro-custo';
import { listarPagamentosDaContaPagar } from '../../api/fn/financeiro/listar-pagamentos-da-conta-pagar';
import { listarPagamentosDaContaReceber } from '../../api/fn/financeiro/listar-pagamentos-da-conta-receber';
import { ContaPagarResponse } from '../../api/models/conta-pagar-response';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { PagamentoResponse } from '../../api/models/pagamento-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { moeda } from '../../compartilhado/formatos';
import { FORMA_PAGAMENTO, STATUS_CONTA } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { TipoConta, abrirRegistrarPagamento } from '../contas/registrar-pagamento';
import { tituloComNome } from '../../nucleo/layout/titulo';

type Conta = ContaReceberResponse | ContaPagarResponse;
type Parcela = {
  id: string;
  parcela: number | null;
  vencimento: string;
  valor: number;
  status: string;
};

const dataBr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** Detalhe da conta (T21/T23): dados, honorário, parcelamento e pagamentos com estorno (D10). */
@Component({
  selector: 'app-detalhe-da-conta',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './detalhe-da-conta.html',
  styleUrl: './detalhe-da-conta.scss',
})
export class DetalheDaConta {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly tipo = input<TipoConta>('receber');
  readonly id = input.required<string>();

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'sem-permissao'>(
    'carregando',
  );
  readonly conta = signal<Conta | null>(null);
  private readonly titulo = tituloComNome(
    this.conta,
    (c) => c.descricao,
    () => (this.receber() ? 'Contas a receber' : 'Contas a pagar'),
  );
  readonly pagamentos = signal<PagamentoResponse[] | null>(null);
  readonly erroPagamentos = signal(false);
  readonly cliente = signal<string | null>(null);
  readonly honorario = signal<{ descricao: string; valor: number } | null>(null);
  readonly parcelas = signal<Parcela[]>([]);
  readonly categoria = signal<string | null>(null);
  readonly centroCusto = signal<string | null>(null);

  readonly STATUS_CONTA = STATUS_CONTA;
  readonly FORMA = FORMA_PAGAMENTO;
  readonly moeda = moeda;
  readonly receber = computed(() => this.tipo() === 'receber');
  readonly lista = computed(() =>
    this.receber() ? '/financeiro/a-receber' : '/financeiro/a-pagar',
  );
  readonly emAberto = computed(() => {
    const status = this.conta()?.status;
    return status === 'ABERTA' || status === 'ATRASADA';
  });
  readonly clienteId = computed(() => {
    const c = this.conta();
    return c && 'clienteId' in c ? c.clienteId : null;
  });
  readonly honorarioId = computed(() => {
    const c = this.conta();
    return c && 'honorarioId' in c ? c.honorarioId : null;
  });
  readonly fornecedor = computed(() => {
    const c = this.conta();
    return c && 'fornecedor' in c ? c.fornecedor : null;
  });
  readonly nomeDoPagamento = computed(() => (this.receber() ? 'recebimento' : 'pagamento'));
  private pedido = 0;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
  }

  async carregar(id = this.id()): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const conta = this.receber()
        ? await this.api.invoke(buscarContaReceber, { id })
        : await this.api.invoke(buscarContaPagar, { id });
      if (pedido !== this.pedido) return;
      this.conta.set(conta);
      this.estado.set('pronto');
      void this.carregarPagamentos();
      void this.carregarVinculos(conta);
    } catch (erro) {
      if (pedido !== this.pedido) return;
      const status = lerProblema(erro).status;
      this.estado.set(
        status === 404 ? 'nao-encontrado' : status === 403 ? 'sem-permissao' : 'erro',
      );
    }
  }

  async carregarPagamentos(): Promise<void> {
    this.erroPagamentos.set(false);
    try {
      const contaId = this.id();
      this.pagamentos.set(
        this.receber()
          ? await this.api.invoke(listarPagamentosDaContaReceber, { contaId })
          : await this.api.invoke(listarPagamentosDaContaPagar, { contaId }),
      );
    } catch {
      this.erroPagamentos.set(true);
    }
  }

  async registrar(): Promise<void> {
    const conta = this.conta()!;
    const mensagem = await abrirRegistrarPagamento(this.dialog, {
      tipo: this.tipo(),
      conta,
      quem: this.quem(),
    });
    if (!mensagem) return;
    this.avisos.open(mensagem, undefined, { duration: 5000 });
    await this.carregar();
  }

  /** D10: o estorno tira o lançamento do caixa e devolve a conta para em aberto. */
  async estornar(p: PagamentoResponse): Promise<void> {
    const receita = this.receber() ? 'A receita' : 'A despesa';
    const resposta = await confirmar(this.dialog, {
      titulo: `Estornar o ${this.nomeDoPagamento()} de ${moeda(p.valor)} de ${dataBr(p.data)}?`,
      consequencia: `${receita} gerada no caixa também sai e a conta volta a ficar em aberto. O estorno fica registrado na auditoria.`,
      rotuloConfirmar: `Estornar ${this.nomeDoPagamento()}`,
    });
    if (resposta !== 'confirmar') return;
    const contaId = this.id();
    await this.executar(
      () =>
        this.receber()
          ? this.api.invoke(estornarPagamentoDaContaReceber, { contaId, pagamentoId: p.id })
          : this.api.invoke(estornarPagamentoDaContaPagar, { contaId, pagamentoId: p.id }),
      `${this.receber() ? 'Recebimento' : 'Pagamento'} estornado.`,
    );
  }

  async cancelar(): Promise<void> {
    const conta = this.conta()!;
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

  quem(): string {
    const conta = this.conta();
    if (!conta) return '';
    return 'fornecedor' in conta ? conta.fornecedor : (this.cliente() ?? 'Cliente');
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

  /** Nomes e o parcelamento carregam à parte: o erro de um não derruba o detalhe. */
  private async carregarVinculos(conta: Conta): Promise<void> {
    const receber = 'clienteId' in conta;
    const [cliente, honorario, parcelamento, categorias, centros] = await Promise.allSettled([
      receber && this.sessao.pode('CLIENTE_VISUALIZAR')
        ? this.api.invoke(buscarCliente, { id: conta.clienteId })
        : null,
      receber && conta.honorarioId
        ? this.api.invoke(buscarHonorario, { id: conta.honorarioId })
        : null,
      conta.parcelamentoId
        ? receber
          ? this.api.invoke(buscarParcelamentoReceber, { id: conta.parcelamentoId })
          : this.api.invoke(buscarParcelamentoPagar, { id: conta.parcelamentoId })
        : null,
      conta.categoriaId ? this.api.invoke(listarCategoria, {}) : null,
      conta.centroCustoId ? this.api.invoke(listarCentroCusto, {}) : null,
    ]);
    const valor = <T>(r: PromiseSettledResult<T>) => (r.status === 'fulfilled' ? r.value : null);
    this.cliente.set(valor(cliente)?.nome ?? null);
    const h = valor(honorario);
    this.honorario.set(h ? { descricao: h.descricao, valor: h.valor } : null);
    this.parcelas.set(
      [...(valor(parcelamento)?.parcelas ?? [])].sort(
        (a, b) => (a.parcela ?? 0) - (b.parcela ?? 0),
      ),
    );
    this.categoria.set(valor(categorias)?.find((c) => c.id === conta.categoriaId)?.nome ?? null);
    this.centroCusto.set(valor(centros)?.find((c) => c.id === conta.centroCustoId)?.nome ?? null);
  }
}
