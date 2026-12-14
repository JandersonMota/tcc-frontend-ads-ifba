import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Params, Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { Api } from '../../api/api';
import { consultarEscritorio } from '../../api/fn/escritorio/consultar-escritorio';
import { ListarProcesso$Params, listarProcesso } from '../../api/fn/processos/listar-processo';
import { PagedModelProcessoResponse } from '../../api/models/paged-model-processo-response';
import { ProcessoResponse } from '../../api/models/processo-response';
import { PaginadorEmPortugues } from '../../compartilhado/paginador';
import { STATUS_PROCESSO } from '../../compartilhado/rotulos';
import { lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { MatDialog } from '@angular/material/dialog';
import { avisarLimite } from '../../compartilhado/limite-do-plano';

type Status = ProcessoResponse['status'];
type FiltroStatus = Status | 'TODOS';
type Estado = 'carregando' | 'pronto' | 'erro' | 'sem-permissao';

const TAMANHO_PADRAO = 20;
const ORDENAVEIS = ['numeroCnj', 'tribunal', 'status', 'dataDistribuicao', 'cadastradoEm'];
/** Clientes mostrados por linha; os demais viram "+N". */
const CLIENTES_VISIVEIS = 2;

/** Lista de processos (HU14), especificada em docs/ux-ui/05-telas/processos.md §1. Os filtros vivem na URL. */
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

@Component({
  selector: 'app-lista-de-processos',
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
    MatPaginatorModule,
    MatProgressBarModule,
    MatSortModule,
    MatTableModule,
  ],
  // Aqui e não no app.config: lá o paginador entraria no carregamento inicial (+200 kB).
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEmPortugues }],
  templateUrl: './lista-de-processos.html',
  styleUrl: './lista-de-processos.scss',
})
export class ListaDeProcessos {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  readonly sessao = inject(Sessao);
  readonly dialog = inject(MatDialog);
  readonly rotulos = STATUS_PROCESSO;
  readonly colunas = ['numeroCnj', 'clientes', 'classe', 'tribunal', 'status', 'dataDistribuicao'];

  // ?busca=&status=&sort=&page=&size= (withComponentInputBinding; parâmetro ausente chega como undefined)
  readonly busca = input('', { transform: (v?: string) => v?.trim() ?? '' });
  readonly status = input<FiltroStatus, string | undefined>('ATIVO', {
    transform: (v) => (v === 'SUSPENSO' || v === 'DESATIVADO' || v === 'TODOS' ? v : 'ATIVO'),
  });
  readonly sort = input<Sort | null, string | undefined>(null, { transform: lerOrdem });
  readonly page = input(0, { transform: (v?: string) => Math.max(0, Math.trunc(Number(v)) || 0) });
  readonly size = input(TAMANHO_PADRAO, {
    transform: (v?: string) => ([10, 20, 50].includes(Number(v)) ? Number(v) : TAMANHO_PADRAO),
  });

  readonly estado = signal<Estado>('carregando');
  readonly resultado = signal<PagedModelProcessoResponse | null>(null);
  /** Processos de todos os status e o limite do plano (RN09), para a faixa de uso e o estado vazio. */
  readonly uso = signal<{ total: number; limite: number } | null>(null);
  readonly campoBusca = new FormControl('', { nonNullable: true });

  readonly pertoDoLimite = computed(() => {
    const uso = this.uso();
    return uso && uso.limite > 0 && uso.total >= uso.limite * 0.8 ? uso : null;
  });
  readonly noLimite = computed(() => {
    const uso = this.uso();
    return uso && uso.limite > 0 && uso.total >= uso.limite ? uso : null;
  });
  readonly avisarLimite = avisarLimite;
  readonly nadaCadastrado = computed(() => this.uso()?.total === 0);

  private pedido = 0;

  constructor() {
    effect(() => {
      const filtro = this.filtro();
      untracked(() => {
        this.campoBusca.setValue(filtro.busca ?? '', { emitEvent: false });
        this.carregar(filtro);
      });
    });
    this.campoBusca.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => {
        if (busca.trim() !== this.busca())
          this.filtrar({ busca: busca.trim() || null, page: null }, true);
      });
    this.carregarUso();
  }

  recarregar(): void {
    this.carregar(this.filtro());
  }

  filtrar(params: Params, substituir = false): void {
    this.router.navigate([], {
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: substituir,
    });
  }

  mudarStatus(status: FiltroStatus): void {
    this.filtrar({ status: status === 'ATIVO' ? null : status, page: null });
  }

  ordenar(ordem: Sort): void {
    this.filtrar({
      sort: ordem.direction ? `${ordem.active},${ordem.direction}` : null,
      page: null,
    });
  }

  paginar(evento: PageEvent): void {
    this.filtrar({
      page: evento.pageIndex || null,
      size: evento.pageSize === TAMANHO_PADRAO ? null : evento.pageSize,
    });
  }

  limparFiltros(): void {
    this.router.navigate([]);
  }

  /** A linha inteira abre a ficha (Fitts); links dentro dela seguem o próprio caminho. */
  abrir(processo: ProcessoResponse, evento: MouseEvent): void {
    if ((evento.target as Element).closest('a, button')) return;
    this.router.navigate(['/processos', processo.id]);
  }

  /** Até dois clientes com link; o resto só conta, com os nomes no title. */
  clientes(processo: ProcessoResponse) {
    const outros = processo.clientes.slice(CLIENTES_VISIVEIS);
    return {
      visiveis: processo.clientes.slice(0, CLIENTES_VISIVEIS),
      outros: outros.length,
      nomesOutros: outros.map((c) => c.nome).join(', '),
    };
  }

  classeEAssunto(processo: ProcessoResponse): string {
    return [processo.classe, processo.assunto].filter(Boolean).join(' · ');
  }

  private filtro(): ListarProcesso$Params {
    const status = this.status();
    const sort = this.sort();
    return {
      busca: this.busca() || undefined,
      status: status === 'TODOS' ? undefined : status,
      sort: sort ? [`${sort.active},${sort.direction}`] : undefined,
      page: this.page(),
      size: this.size(),
    };
  }

  private async carregar(filtro: ListarProcesso$Params): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const resultado = await this.api.invoke(listarProcesso, filtro);
      if (pedido !== this.pedido) return; // chegou depois de um filtro mais novo
      this.resultado.set(resultado);
      this.estado.set('pronto');
    } catch (erro) {
      if (pedido !== this.pedido) return;
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  private async carregarUso(): Promise<void> {
    try {
      const [escritorio, todos] = await Promise.all([
        this.api.invoke(consultarEscritorio),
        this.api.invoke(listarProcesso, { size: 1 }),
      ]);
      this.uso.set({ total: todos.page.totalElements, limite: escritorio.limites.processos });
    } catch {
      this.uso.set(null); // sem a faixa de uso, a lista continua funcionando
    }
  }
}

/** "campo,asc|desc" da URL → Sort; campo fora da lista da API é ignorado. */
function lerOrdem(valor?: string): Sort | null {
  const [campo, direcao] = valor?.split(',') ?? [];
  return ORDENAVEIS.includes(campo) && (direcao === 'asc' || direcao === 'desc')
    ? { active: campo, direction: direcao }
    : null;
}
