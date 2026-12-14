import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { listarHonorario } from '../../api/fn/financeiro/listar-honorario';
import { listarProcesso } from '../../api/fn/processos/listar-processo';
import { HonorarioResponse } from '../../api/models/honorario-response';
import { moeda } from '../../compartilhado/formatos';
import { TIPO_HONORARIO } from '../../compartilhado/rotulos';
import { lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { AbasDoFinanceiro } from '../abas';
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

type Tipo = HonorarioResponse['tipo'];
const TIPOS = Object.keys(TIPO_HONORARIO) as Tipo[];
// shortcut: uma página de 200 honorários e nomes de até 200 clientes e processos; paginar quando passar disso.
const TAMANHO = 200;

/** Lista de honorários (T25, HU22), em docs/ux-ui/05-telas/financeiro.md §4. */
@Component({
  selector: 'app-honorarios',
  imports: [
    DicaDeAtalho,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    AbasDoFinanceiro,
  ],
  templateUrl: './honorarios.html',
  styleUrl: './honorarios.scss',
})
export class Honorarios {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  readonly sessao = inject(Sessao);

  /** ?tipo=FIXO|PARCELADO|POR_ETAPA; sem ele, todos. */
  readonly tipo = input<Tipo | undefined, string | undefined>(undefined, {
    transform: (v) => (TIPOS.includes(v as Tipo) ? (v as Tipo) : undefined),
  });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly honorarios = signal<HonorarioResponse[] | null>(null);
  readonly total = signal(0);
  readonly clientes = signal<Record<string, string>>({});
  readonly processos = signal<Record<string, string>>({});
  readonly TIPO = TIPO_HONORARIO;
  readonly tipos = Object.entries(TIPO_HONORARIO);
  readonly moeda = moeda;
  private pedido = 0;

  constructor() {
    effect(() => {
      const tipo = this.tipo();
      untracked(() => this.carregar(tipo));
    });
    void this.carregarNomes();
  }

  async carregar(tipo = this.tipo()): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const pagina = await this.api.invoke(listarHonorario, { tipo, size: TAMANHO });
      if (pedido !== this.pedido) return;
      this.honorarios.set(pagina.content);
      this.total.set(pagina.page?.totalElements ?? pagina.content.length);
      this.estado.set('pronto');
    } catch (erro) {
      if (pedido === this.pedido)
        this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  filtrar(tipo: string): void {
    this.router.navigate([], {
      queryParams: { tipo: tipo === 'TODOS' ? null : tipo },
      replaceUrl: true,
    });
  }

  private async carregarNomes(): Promise<void> {
    const [clientes, processos] = await Promise.allSettled([
      this.sessao.pode('CLIENTE_VISUALIZAR')
        ? this.api.invoke(listarCliente, { situacao: 'TODOS', size: TAMANHO })
        : null,
      this.sessao.pode('PROCESSO_VISUALIZAR')
        ? this.api.invoke(listarProcesso, { size: TAMANHO })
        : null,
    ]);
    if (clientes.status === 'fulfilled' && clientes.value)
      this.clientes.set(Object.fromEntries(clientes.value.content.map((c) => [c.id, c.nome])));
    if (processos.status === 'fulfilled' && processos.value)
      this.processos.set(
        Object.fromEntries(processos.value.content.map((p) => [p.id, p.numeroCnj])),
      );
  }
}
