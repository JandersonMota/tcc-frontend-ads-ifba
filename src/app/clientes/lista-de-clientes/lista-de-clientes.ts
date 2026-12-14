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
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Params, Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { Api } from '../../api/api';
import { desativarCliente } from '../../api/fn/clientes/desativar-cliente';
import { excluirCliente } from '../../api/fn/clientes/excluir-cliente';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { reativarCliente } from '../../api/fn/clientes/reativar-cliente';
import { consultarEscritorio } from '../../api/fn/escritorio/consultar-escritorio';
import { ClienteResponse } from '../../api/models/cliente-response';
import { PagedModelClienteResponse } from '../../api/models/paged-model-cliente-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { DocumentoPipe, TelefonePipe } from '../../compartilhado/formatos';
import { PaginadorEmPortugues } from '../../compartilhado/paginador';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { avisarLimite } from '../../compartilhado/limite-do-plano';

type Situacao = 'ATIVO' | 'DESATIVADO' | 'TODOS';
type Estado = 'carregando' | 'pronto' | 'erro' | 'sem-permissao';

const TAMANHO_PADRAO = 20;

/** Lista de clientes (HU13), especificada em docs/ux-ui/05-telas/clientes.md §1. Os filtros vivem na URL. */
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

@Component({
  selector: 'app-lista-de-clientes',
  imports: [
    DicaDeAtalho,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatTableModule,
    DocumentoPipe,
    TelefonePipe,
  ],
  // Aqui e não no app.config: lá o paginador entraria no carregamento inicial (+200 kB).
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEmPortugues }],
  templateUrl: './lista-de-clientes.html',
  styleUrl: './lista-de-clientes.scss',
})
export class ListaDeClientes {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  // ?busca=&situacao=&page=&size= (withComponentInputBinding; parâmetro ausente chega como undefined)
  readonly busca = input('', { transform: (v?: string) => v?.trim() ?? '' });
  readonly situacao = input<Situacao, string | undefined>('ATIVO', {
    transform: (v) => (v === 'DESATIVADO' || v === 'TODOS' ? v : 'ATIVO'),
  });
  readonly page = input(0, { transform: (v?: string) => Math.max(0, Math.trunc(Number(v)) || 0) });
  readonly size = input(TAMANHO_PADRAO, {
    transform: (v?: string) => ([10, 20, 50].includes(Number(v)) ? Number(v) : TAMANHO_PADRAO),
  });

  readonly estado = signal<Estado>('carregando');
  readonly resultado = signal<PagedModelClienteResponse | null>(null);
  /** Clientes ativos + desativados e o limite do plano (RN09), para a faixa de uso e o estado vazio. */
  readonly uso = signal<{ total: number; limite: number } | null>(null);
  readonly campoBusca = new FormControl('', { nonNullable: true });

  readonly colunas = computed(() =>
    this.situacao() === 'ATIVO'
      ? ['nome', 'documento', 'telefone', 'acoes']
      : ['nome', 'documento', 'telefone', 'situacao', 'acoes'],
  );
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
      const filtro = {
        busca: this.busca() || undefined,
        situacao: this.situacao(),
        page: this.page(),
        size: this.size(),
      };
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
    this.carregar({
      busca: this.busca() || undefined,
      situacao: this.situacao(),
      page: this.page(),
      size: this.size(),
    });
  }

  filtrar(params: Params, substituir = false): void {
    this.router.navigate([], {
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: substituir,
    });
  }

  mudarSituacao(situacao: Situacao): void {
    this.filtrar({ situacao: situacao === 'ATIVO' ? null : situacao, page: null });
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

  /** A linha inteira abre a ficha (Fitts); links e botões dentro dela seguem o próprio caminho. */
  abrir(cliente: ClienteResponse, evento: MouseEvent): void {
    if ((evento.target as Element).closest('a, button')) return;
    this.router.navigate(['/clientes', cliente.id]);
  }

  async desativar(cliente: ClienteResponse): Promise<void> {
    if (!(await this.executar(() => this.api.invoke(desativarCliente, { id: cliente.id })))) return;
    this.avisar('Cliente desativado.', 'Desfazer', () => this.reativar(cliente, false));
  }

  async reativar(cliente: ClienteResponse, avisar = true): Promise<void> {
    if (!(await this.executar(() => this.api.invoke(reativarCliente, { id: cliente.id })))) return;
    if (avisar) this.avisar('Cliente reativado.', 'Desfazer', () => this.desativar(cliente));
  }

  async excluir(cliente: ClienteResponse): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir o cliente ${cliente.nome}?`,
      consequencia:
        'O cadastro e os documentos anexados serão apagados de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir cliente',
      alternativa: cliente.ativo
        ? {
            texto:
              'Se você só não quer mais vê-lo na lista, desative-o: o histórico continua guardado.',
            rotulo: 'Desativar',
          }
        : undefined,
    });
    if (resposta === 'alternativa') return this.desativar(cliente);
    if (resposta !== 'confirmar') return;

    try {
      await this.api.invoke(excluirCliente, { id: cliente.id });
      this.avisos.open('Cliente excluído.', undefined, { duration: 5000 });
      this.recarregar();
      this.carregarUso();
    } catch (erro) {
      const problema = lerProblema(erro);
      // 422: cliente com processos, contratos, contas ou honorários (RN13). A saída é desativar.
      if (problema.status === 422 && cliente.ativo) {
        this.avisar(problema.detail ?? 'Este cliente não pode ser excluído.', 'Desativar', () =>
          this.desativar(cliente),
        );
      } else {
        this.avisar(mensagemDeErro(problema.status, problema.detail));
      }
    }
  }

  private async carregar(filtro: Parameters<typeof listarCliente>[2]): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const resultado = await this.api.invoke(listarCliente, filtro);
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
        this.api.invoke(listarCliente, { situacao: 'TODOS', size: 1 }),
      ]);
      this.uso.set({ total: todos.page.totalElements, limite: escritorio.limites.clientes });
    } catch {
      this.uso.set(null); // sem a faixa de uso, a lista continua funcionando
    }
  }

  /** Executa uma mudança de situação e recarrega; em caso de erro, avisa e devolve false. */
  private async executar(acao: () => Promise<unknown>): Promise<boolean> {
    try {
      await acao();
      this.recarregar();
      return true;
    } catch (erro) {
      const problema = lerProblema(erro);
      this.avisar(mensagemDeErro(problema.status, problema.detail));
      return false;
    }
  }

  private avisar(mensagem: string, acao?: string, aoAgir?: () => void): void {
    const aviso = this.avisos.open(mensagem, acao, { duration: acao ? 8000 : 5000 });
    if (aoAgir) aviso.onAction().subscribe(aoAgir);
  }
}

function mensagemDeErro(status: number, detail?: string): string {
  return status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE);
}
