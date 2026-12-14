import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Api } from '../../api/api';
import { excluirDespesa } from '../../api/fn/financeiro/excluir-despesa';
import { excluirReceita } from '../../api/fn/financeiro/excluir-receita';
import { listarCategoria } from '../../api/fn/financeiro/listar-categoria';
import { listarCentroCusto } from '../../api/fn/financeiro/listar-centro-custo';
import { listarDespesa } from '../../api/fn/financeiro/listar-despesa';
import { listarReceita } from '../../api/fn/financeiro/listar-receita';
import { LancamentoResponse } from '../../api/models/lancamento-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { moeda } from '../../compartilhado/formatos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { AbasDoFinanceiro } from '../abas';
import { fimDoMes } from '../contas/contas';
import { TipoLancamento, abrirLancamento } from './lancamento';
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

type Origem = 'AVULSA' | 'PAGAMENTO';
const mesAtual = () => new Date().toLocaleDateString('sv-SE').slice(0, 7);
// shortcut: até 200 lançamentos de cada lado por mês; paginar quando um mês passar disso.
const TAMANHO = 200;

/** Mês vizinho no formato AAAA-MM. */
export function outroMes(mes: string, passo: number): string {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + passo, 1)).toISOString().slice(0, 7);
}

export const somar = (lista: LancamentoResponse[]) =>
  Math.round(lista.reduce((t, l) => t + l.valor, 0) * 100) / 100;

/** Caixa: receitas e despesas do mês lado a lado, com o saldo (T29, HU25). */
@Component({
  selector: 'app-caixa',
  imports: [
    DicaDeAtalho,
    DatePipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatMenuModule,
    AbasDoFinanceiro,
  ],
  templateUrl: './caixa.html',
  styleUrl: './caixa.scss',
})
export class Caixa {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  /** ?mes=AAAA-MM; o padrão é o mês atual. */
  readonly mes = input(mesAtual(), {
    transform: (v: string | undefined) => (v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : mesAtual()),
  });
  /** ?origem=AVULSA|PAGAMENTO; sem ela, todas. */
  readonly origem = input<Origem | undefined, string | undefined>(undefined, {
    transform: (v) => (v === 'AVULSA' || v === 'PAGAMENTO' ? v : undefined),
  });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly receitas = signal<LancamentoResponse[]>([]);
  readonly despesas = signal<LancamentoResponse[]>([]);
  readonly categorias = signal<{ id: string; nome: string; tipo: TipoLancamento }[]>([]);
  readonly centros = signal<{ id: string; nome: string }[]>([]);
  readonly nomes = computed(
    () =>
      Object.fromEntries(
        [...this.categorias(), ...this.centros()].map((c) => [c.id, c.nome]),
      ) as Record<string, string>,
  );
  readonly totalReceitas = computed(() => somar(this.receitas()));
  readonly totalDespesas = computed(() => somar(this.despesas()));
  readonly saldo = computed(
    () => Math.round((this.totalReceitas() - this.totalDespesas()) * 100) / 100,
  );
  readonly noMesAtual = computed(() => this.mes() >= mesAtual());
  readonly inicioDoMes = computed(() => `${this.mes()}-01`);
  readonly moeda = moeda;
  readonly outroMes = outroMes;
  private pedido = 0;

  constructor() {
    effect(() => {
      const mes = this.mes();
      const origem = this.origem();
      untracked(() => this.carregar(mes, origem));
    });
    this.api.invoke(listarCategoria, {}).then(
      (l) => this.categorias.set(l),
      () => undefined,
    );
    this.api.invoke(listarCentroCusto, {}).then(
      (l) => this.centros.set(l),
      () => undefined,
    );
  }

  async carregar(mes = this.mes(), origem = this.origem()): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    const params = { dataDe: `${mes}-01`, dataAte: fimDoMes(`${mes}-01`), origem, size: TAMANHO };
    try {
      const [receitas, despesas] = await Promise.all([
        this.api.invoke(listarReceita, params),
        this.api.invoke(listarDespesa, params),
      ]);
      if (pedido !== this.pedido) return;
      this.receitas.set(receitas.content);
      this.despesas.set(despesas.content);
      this.estado.set('pronto');
    } catch (erro) {
      if (pedido === this.pedido)
        this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  navegar(mudanca: { mes?: string; origem?: string | null }): void {
    const mes = mudanca.mes ?? this.mes();
    this.router.navigate([], {
      queryParams: {
        mes: mes === mesAtual() ? null : mes,
        origem: mudanca.origem === undefined ? (this.origem() ?? null) : mudanca.origem,
      },
      replaceUrl: true,
    });
  }

  async lancar(tipo: TipoLancamento, lancamento?: LancamentoResponse): Promise<void> {
    const mensagem = await abrirLancamento(this.dialog, {
      tipo,
      lancamento,
      categorias: this.categorias().filter((c) => c.tipo === tipo),
      centros: this.centros(),
    });
    if (!mensagem) return;
    this.avisos.open(mensagem, undefined, { duration: 5000 });
    await this.carregar();
  }

  async excluir(tipo: TipoLancamento, l: LancamentoResponse): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir a ${tipo === 'RECEITA' ? 'receita' : 'despesa'} "${l.descricao}" de ${moeda(l.valor)}?`,
      consequencia: 'O lançamento sai do caixa. A exclusão fica registrada na auditoria.',
      rotuloConfirmar: 'Excluir',
    });
    if (resposta !== 'confirmar') return;
    try {
      await (tipo === 'RECEITA'
        ? this.api.invoke(excluirReceita, { id: l.id })
        : this.api.invoke(excluirDespesa, { id: l.id }));
      this.avisos.open('Lançamento excluído.', undefined, { duration: 5000 });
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
}
