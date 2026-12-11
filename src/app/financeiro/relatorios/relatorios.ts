import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Api } from '../../api/api';
import { fluxoDeCaixa$Csv } from '../../api/fn/financeiro/fluxo-de-caixa-csv';
import { fluxoDeCaixa$Json } from '../../api/fn/financeiro/fluxo-de-caixa-json';
import { porCategoria$Csv } from '../../api/fn/financeiro/por-categoria-csv';
import { porCategoria$Json } from '../../api/fn/financeiro/por-categoria-json';
import { porCentroCusto$Csv } from '../../api/fn/financeiro/por-centro-custo-csv';
import { porCentroCusto$Json } from '../../api/fn/financeiro/por-centro-custo-json';
import { FluxoDeCaixaResponse } from '../../api/models/fluxo-de-caixa-response';
import { RelatorioPorCategoriaResponse } from '../../api/models/relatorio-por-categoria-response';
import { RelatorioPorCentroCustoResponse } from '../../api/models/relatorio-por-centro-custo-response';
import { moeda } from '../../compartilhado/formatos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { AbasDoFinanceiro } from '../abas';
import { fimDoMes } from '../contas/contas';

export type Relatorio = 'fluxo' | 'categoria' | 'centro';
export type Atalho = 'mes' | 'mes-passado' | 'ano' | 'personalizado';
const RELATORIOS: Record<Relatorio, string> = {
  fluxo: 'Fluxo de caixa',
  categoria: 'Por categoria',
  centro: 'Por centro de custo',
};
const ATALHOS: Record<Atalho, string> = {
  mes: 'Este mês',
  'mes-passado': 'Mês passado',
  ano: 'Este ano',
  personalizado: 'Personalizado',
};
const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Primeiro e último dia de cada atalho; o personalizado devolve as datas que vieram. */
export function periodoDoAtalho(
  atalho: Atalho,
  hoje: string,
  de = '',
  ate = '',
): { de: string; ate: string } {
  const ano = hoje.slice(0, 4);
  if (atalho === 'ano') return { de: `${ano}-01-01`, ate: `${ano}-12-31` };
  if (atalho === 'personalizado') return { de, ate };
  const [a, m] = hoje.split('-').map(Number);
  const mes =
    atalho === 'mes' ? hoje.slice(0, 7) : new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7);
  return { de: `${mes}-01`, ate: fimDoMes(`${mes}-01`) };
}

/** Até 62 dias, por dia; até 60 meses, por mês (o limite da API); acima disso, null. */
export function agrupamentoPara(de: string, ate: string): 'DIA' | 'MES' | null {
  const dias = (Date.parse(ate) - Date.parse(de)) / 86_400_000 + 1;
  if (dias <= 62) return 'DIA';
  const meses =
    (+ate.slice(0, 4) - +de.slice(0, 4)) * 12 + (+ate.slice(5, 7) - +de.slice(5, 7)) + 1;
  return meses <= 60 ? 'MES' : null;
}

/** Relatórios do financeiro (T30, HU32), em docs/ux-ui/05-telas/financeiro.md §6. */
@Component({
  selector: 'app-relatorios',
  imports: [
    DatePipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    AbasDoFinanceiro,
  ],
  templateUrl: './relatorios.html',
  styleUrl: './relatorios.scss',
})
export class Relatorios {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);

  readonly relatorio = input<Relatorio, string | undefined>('fluxo', {
    transform: (v) => (v && v in RELATORIOS ? (v as Relatorio) : 'fluxo'),
  });
  readonly periodo = input<Atalho, string | undefined>('mes', {
    transform: (v) => (v && v in ATALHOS ? (v as Atalho) : 'mes'),
  });
  /** Só no personalizado. */
  readonly de = input<string>();
  readonly ate = input<string>();

  readonly HOJE = new Date().toLocaleDateString('sv-SE');
  readonly relatorios = Object.entries(RELATORIOS);
  readonly atalhos = Object.entries(ATALHOS);
  readonly moeda = moeda;

  readonly intervalo = computed(() =>
    periodoDoAtalho(this.periodo(), this.HOJE, this.de(), this.ate()),
  );
  /** Mensagem que impede a consulta, ou null. */
  readonly problemaNoPeriodo = computed(() => {
    const { de, ate } = this.intervalo();
    if (!DATA.test(de) || !DATA.test(ate)) return 'Escolha o início e o fim do período.';
    if (ate < de) return 'O fim do período não pode ser antes do início.';
    if (this.relatorio() === 'fluxo' && !agrupamentoPara(de, ate))
      return 'O fluxo de caixa vai até 60 meses. Escolha um período menor.';
    return null;
  });
  readonly agrupamento = computed(() => {
    const { de, ate } = this.intervalo();
    return agrupamentoPara(de, ate) ?? 'MES';
  });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly fluxo = signal<FluxoDeCaixaResponse | null>(null);
  readonly categorias = signal<RelatorioPorCategoriaResponse | null>(null);
  readonly centros = signal<RelatorioPorCentroCustoResponse | null>(null);
  readonly exportando = signal(false);
  /** Maior valor do gráfico do fluxo, para a escala das colunas. */
  readonly escala = computed(() =>
    Math.max(
      1,
      ...(this.fluxo()?.linhas ?? []).flatMap((l) => [
        l.receitas + l.aReceber,
        l.despesas + l.aPagar,
      ]),
    ),
  );
  private pedido = 0;

  constructor() {
    effect(() => {
      const relatorio = this.relatorio();
      const { de, ate } = this.intervalo();
      const problema = this.problemaNoPeriodo();
      untracked(() => {
        if (!problema) void this.carregar(relatorio, de, ate);
      });
    });
  }

  async carregar(
    relatorio = this.relatorio(),
    de = this.intervalo().de,
    ate = this.intervalo().ate,
  ): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    const params = { dataDe: de, dataAte: ate };
    try {
      if (relatorio === 'fluxo') {
        const r = await this.api.invoke(fluxoDeCaixa$Json, {
          ...params,
          agrupamento: this.agrupamento(),
        });
        if (pedido === this.pedido) this.fluxo.set(r);
      } else if (relatorio === 'categoria') {
        const r = await this.api.invoke(porCategoria$Json, params);
        if (pedido === this.pedido) this.categorias.set(r);
      } else {
        const r = await this.api.invoke(porCentroCusto$Json, params);
        if (pedido === this.pedido) this.centros.set(r);
      }
      if (pedido === this.pedido) this.estado.set('pronto');
    } catch (erro) {
      if (pedido === this.pedido)
        this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  navegar(mudanca: Record<string, string | null>): void {
    this.router.navigate([], {
      queryParams: mudanca,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  escolherPeriodo(atalho: Atalho): void {
    // O personalizado começa do período que estava na tela.
    const { de, ate } = this.intervalo();
    this.navegar(
      atalho === 'personalizado'
        ? { periodo: atalho, de, ate }
        : { periodo: atalho === 'mes' ? null : atalho, de: null, ate: null },
    );
  }

  async exportar(): Promise<void> {
    if (this.exportando() || this.problemaNoPeriodo()) return;
    this.exportando.set(true);
    const { de, ate } = this.intervalo();
    const params = { dataDe: de, dataAte: ate, formato: 'csv' };
    const relatorio = this.relatorio();
    try {
      const csv =
        relatorio === 'fluxo'
          ? await this.api.invoke(fluxoDeCaixa$Csv, { ...params, agrupamento: this.agrupamento() })
          : relatorio === 'categoria'
            ? await this.api.invoke(porCategoria$Csv, params)
            : await this.api.invoke(porCentroCusto$Csv, params);
      const url = URL.createObjectURL(csv);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${{ fluxo: 'fluxo-de-caixa', categoria: 'por-categoria', centro: 'por-centro-de-custo' }[relatorio]}_${de}_${ate}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      this.avisos.open(
        status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
        undefined,
        { duration: 6000 },
      );
    } finally {
      this.exportando.set(false);
    }
  }
}
