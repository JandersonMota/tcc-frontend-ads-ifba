import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { ListarContrato$Params, listarContrato } from '../../api/fn/financeiro/listar-contrato';
import { ContratoResponse } from '../../api/models/contrato-response';
import { moeda } from '../../compartilhado/formatos';
import { STATUS_CONTRATO } from '../../compartilhado/rotulos';
import { lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { AbasDoFinanceiro } from '../abas';
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

/** Vigente com o fim já passado aparece como Vencido. */
export const situacaoDoContrato = (c: ContratoResponse) =>
  c.status === 'VIGENTE' && c.vencido ? 'VENCIDO' : c.status;

const FILTROS: Record<string, { rotulo: string; params: ListarContrato$Params }> = {
  vigentes: { rotulo: 'Vigentes', params: { status: ['VIGENTE'] } },
  vencidos: { rotulo: 'Vencidos', params: { vencido: true } },
  encerrados: { rotulo: 'Encerrados', params: { status: ['ENCERRADO'] } },
  cancelados: { rotulo: 'Cancelados', params: { status: ['CANCELADO'] } },
  todos: { rotulo: 'Todos', params: {} },
};
// shortcut: uma página de 200 contratos e nomes de até 200 clientes; paginar quando passar disso.
const TAMANHO = 200;

/** Lista de contratos (T27, HU31), em docs/ux-ui/05-telas/financeiro.md §4. */
@Component({
  selector: 'app-contratos',
  imports: [
    DicaDeAtalho,
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    AbasDoFinanceiro,
  ],
  templateUrl: './contratos.html',
  styleUrl: '../honorarios/honorarios.scss',
})
export class Contratos {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  readonly sessao = inject(Sessao);

  /** ?filtro=vigentes|vencidos|encerrados|cancelados|todos; o padrão é vigentes. */
  readonly filtro = input('vigentes', {
    transform: (v: string | undefined) => (v && v in FILTROS ? v : 'vigentes'),
  });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly contratos = signal<ContratoResponse[] | null>(null);
  readonly total = signal(0);
  readonly clientes = signal<Record<string, string>>({});
  readonly filtros = Object.entries(FILTROS).map(([chave, f]) => ({ chave, rotulo: f.rotulo }));
  readonly STATUS = STATUS_CONTRATO;
  readonly situacao = situacaoDoContrato;
  readonly moeda = moeda;
  private pedido = 0;

  constructor() {
    effect(() => {
      const filtro = this.filtro();
      untracked(() => this.carregar(filtro));
    });
    if (this.sessao.pode('CLIENTE_VISUALIZAR'))
      this.api
        .invoke(listarCliente, { situacao: 'TODOS', size: TAMANHO })
        .then((p) => this.clientes.set(Object.fromEntries(p.content.map((c) => [c.id, c.nome]))))
        .catch(() => undefined);
  }

  async carregar(filtro = this.filtro()): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const pagina = await this.api.invoke(listarContrato, {
        ...FILTROS[filtro].params,
        size: TAMANHO,
      });
      if (pedido !== this.pedido) return;
      this.contratos.set(pagina.content);
      this.total.set(pagina.page?.totalElements ?? pagina.content.length);
      this.estado.set('pronto');
    } catch (erro) {
      if (pedido === this.pedido)
        this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  filtrar(filtro: string): void {
    this.router.navigate([], {
      queryParams: { filtro: filtro === 'vigentes' ? null : filtro },
      replaceUrl: true,
    });
  }
}
