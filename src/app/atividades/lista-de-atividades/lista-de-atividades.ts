import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { assumir } from '../../api/fn/atividades/assumir';
import { bloquear } from '../../api/fn/atividades/bloquear';
import { cancelarAtividade } from '../../api/fn/atividades/cancelar-atividade';
import { concluir } from '../../api/fn/atividades/concluir';
import { desbloquear } from '../../api/fn/atividades/desbloquear';
import { iniciar } from '../../api/fn/atividades/iniciar';
import { listarAtividade } from '../../api/fn/atividades/listar-atividade';
import { reabrirAtividade } from '../../api/fn/atividades/reabrir-atividade';
import { retomar } from '../../api/fn/atividades/retomar';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { quando, somarDias } from '../../compartilhado/formatos';
import { PRIORIDADE, STATUS_ATIVIDADE } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

type Visao = 'minhas' | 'fila' | 'todas';
type Status = AtividadeResponse['status'];
export type Transicao =
  'iniciar' | 'concluir' | 'retomar' | 'desbloquear' | 'reabrir' | 'bloquear' | 'cancelar';

const VISOES: Visao[] = ['minhas', 'fila', 'todas'];
/** Colunas do quadro: "Cancelada" fica de fora (estado final, só poluiria). */
export const COLUNAS: Status[] = ['A_FAZER', 'EM_ANDAMENTO', 'REFAZER', 'BLOQUEADA', 'CONCLUIDA'];
// shortcut: uma página de 200 por visão; paginar quando um escritório passar disso.
const TAMANHO = 200;

const OPERACAO = {
  iniciar,
  concluir,
  retomar,
  desbloquear,
  reabrir: reabrirAtividade,
  bloquear,
  cancelar: cancelarAtividade,
};
const ROTULO: Record<Transicao, string> = {
  iniciar: 'Iniciar',
  concluir: 'Concluir',
  retomar: 'Retomar',
  desbloquear: 'Desbloquear',
  reabrir: 'Reabrir',
  bloquear: 'Bloquear',
  cancelar: 'Cancelar',
};
const FEITO: Record<Transicao, string> = {
  iniciar: 'Atividade iniciada.',
  concluir: 'Atividade concluída.',
  retomar: 'Atividade retomada.',
  desbloquear: 'Atividade desbloqueada.',
  reabrir: 'Atividade reaberta.',
  bloquear: 'Atividade bloqueada.',
  cancelar: 'Atividade cancelada.',
};
/** A transição que desfaz outra, quando existe (docs/ux-ui/04 §5). */
const INVERSA: Partial<Record<Transicao, Transicao>> = {
  concluir: 'reabrir',
  bloquear: 'desbloquear',
};

/** Ações válidas no status atual: a primária vai na linha, as outras no menu (docs/ux-ui/04 §5). */
export function acoes(status: Status): { primaria?: Transicao; outras: Transicao[] } {
  switch (status) {
    case 'A_FAZER':
      return { primaria: 'iniciar', outras: ['bloquear', 'cancelar'] };
    case 'EM_ANDAMENTO':
      return { primaria: 'concluir', outras: ['bloquear', 'cancelar'] };
    case 'REFAZER':
      return { primaria: 'retomar', outras: ['bloquear', 'cancelar'] };
    case 'BLOQUEADA':
      return { primaria: 'desbloquear', outras: ['cancelar'] };
    case 'CONCLUIDA':
      return { outras: ['reabrir'] };
    default:
      return { outras: [] };
  }
}

export interface GrupoDeUrgencia {
  titulo: string;
  atrasadas: boolean;
  itens: AtividadeResponse[];
}

/** Atrasadas · Hoje · Esta semana (próximos 7 dias) · Depois · Sem prazo; a ordem da API é mantida. */
export function porUrgencia(atividades: AtividadeResponse[], hoje: string): GrupoDeUrgencia[] {
  const semana = somarDias(hoje, 7);
  const grupos: GrupoDeUrgencia[] = [
    { titulo: 'Atrasadas', atrasadas: true, itens: [] },
    { titulo: 'Hoje', atrasadas: false, itens: [] },
    { titulo: 'Esta semana', atrasadas: false, itens: [] },
    { titulo: 'Depois', atrasadas: false, itens: [] },
    { titulo: 'Sem prazo', atrasadas: false, itens: [] },
  ];
  for (const a of atividades) {
    const p = a.prazo?.slice(0, 10);
    const i = !p ? 4 : p < hoje ? 0 : p === hoje ? 1 : p <= semana ? 2 : 3;
    grupos[i].itens.push(a);
  }
  return grupos.filter((g) => g.itens.length);
}

/** Atividades (HU20, HU21, HU28): Minhas, Fila das minhas equipes e Todas (docs/ux-ui/05-telas/atividades.md §1 a §3). */
@Component({
  selector: 'app-lista-de-atividades',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTabsModule,
  ],
  templateUrl: './lista-de-atividades.html',
  styleUrl: './lista-de-atividades.scss',
})
export class ListaDeAtividades {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly visao = input<Visao, string | undefined>('minhas', {
    transform: (v) => (VISOES.includes(v as Visao) ? (v as Visao) : 'minhas'),
  });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly atividades = signal<AtividadeResponse[]>([]);
  /** Tamanho da fila das minhas equipes; a aba só aparece com algo nela. */
  readonly fila = signal(0);
  readonly nomes = signal<Record<string, string>>({});

  readonly HOJE = new Date().toLocaleDateString('sv-SE');
  readonly quando = quando;
  readonly PRIORIDADE = PRIORIDADE;
  readonly STATUS = STATUS_ATIVIDADE;
  readonly COLUNAS = COLUNAS;
  readonly ROTULO = ROTULO;
  readonly acoes = acoes;

  readonly grupos = computed(() => porUrgencia(this.atividades(), this.HOJE));
  readonly colunas = computed(() =>
    COLUNAS.map((status) => ({
      status,
      itens: this.atividades().filter((a) => a.status === status),
    })),
  );

  private pedido = 0;

  constructor() {
    effect(() => {
      const visao = this.visao();
      untracked(() => this.carregar(visao));
    });
    const perfil = this.sessao.perfil();
    if (perfil) this.nomes.set({ [perfil.id]: perfil.nome });
    if (this.sessao.pode('USUARIO_VISUALIZAR')) void this.carregarNomes();
  }

  async carregar(visao = this.visao()): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const [atividades, fila] = await Promise.all([
        this.buscar(visao),
        this.api.invoke(listarAtividade, { responsavel: 'nenhum', equipe: 'minhas', size: 1 }),
      ]);
      if (pedido !== this.pedido) return; // chegou depois de uma troca de visão
      this.atividades.set(atividades);
      this.fila.set(fila.page.totalElements);
      this.estado.set('pronto');
    } catch (erro) {
      if (pedido !== this.pedido) return;
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  mudarVisao(indice: number): void {
    const visao = this.visoes()[indice];
    this.router.navigate([], {
      queryParams: { visao: visao === 'minhas' ? null : visao },
      replaceUrl: true,
    });
  }

  /** As visões mostradas; a Fila some quando está vazia e não é a atual. */
  readonly visoes = computed(() =>
    VISOES.filter((v) => v !== 'fila' || this.fila() > 0 || this.visao() === 'fila'),
  );
  readonly indiceAba = computed(() => this.visoes().indexOf(this.visao()));

  /** Responsável ou ATIVIDADE_EDITAR mudam o status. */
  podeMudar(a: AtividadeResponse): boolean {
    return a.responsavelId === this.sessao.perfil()?.id || this.sessao.pode('ATIVIDADE_EDITAR');
  }

  async transicao(a: AtividadeResponse, t: Transicao, avisar = true): Promise<void> {
    if (t === 'cancelar') {
      const resposta = await confirmar(this.dialog, {
        titulo: `Cancelar a atividade "${a.titulo}"?`,
        consequencia: 'Cancelada é um estado final: ela não poderá ser reaberta.',
        rotuloConfirmar: 'Cancelar atividade',
      });
      if (resposta !== 'confirmar') return;
    }
    // Concluir é otimista: a linha some na hora e volta se a API recusar.
    const antes = this.atividades();
    if (t === 'concluir' && this.visao() !== 'todas')
      this.atividades.set(antes.filter((x) => x.id !== a.id));
    try {
      await this.api.invoke(OPERACAO[t], { id: a.id });
      const inversa = INVERSA[t];
      if (avisar) {
        const aviso = this.avisos.open(FEITO[t], inversa && ROTULO[inversa], {
          duration: inversa ? 8000 : 5000,
        });
        if (inversa) aviso.onAction().subscribe(() => this.transicao(a, inversa, false));
      }
      await this.carregar();
    } catch (erro) {
      this.atividades.set(antes);
      this.tratarErro(erro);
    }
  }

  async assumir(a: AtividadeResponse): Promise<void> {
    try {
      await this.api.invoke(assumir, { id: a.id });
      this.avisos.open('Atividade assumida. Ela está agora em Minhas.', undefined, {
        duration: 5000,
      });
      await this.carregar();
    } catch (erro) {
      this.tratarErro(erro);
    }
  }

  private buscar(visao: Visao): Promise<AtividadeResponse[]> {
    const filtro =
      visao === 'minhas'
        ? { responsavel: 'eu' }
        : visao === 'fila'
          ? { responsavel: 'nenhum', equipe: 'minhas' }
          : null;
    if (filtro)
      return this.api.invoke(listarAtividade, { ...filtro, size: TAMANHO }).then((p) => p.content);
    // Quadro: as pendentes e as concluídas mais recentes (a API, por padrão, esconde as concluídas).
    return Promise.all([
      this.api.invoke(listarAtividade, {
        status: ['A_FAZER', 'EM_ANDAMENTO', 'REFAZER', 'BLOQUEADA'],
        size: TAMANHO,
      }),
      this.api.invoke(listarAtividade, {
        status: ['CONCLUIDA'],
        size: 20,
        sort: ['criadaEm,desc'],
      }),
    ]).then(([pendentes, concluidas]) => [...pendentes.content, ...concluidas.content]);
  }

  private async carregarNomes(): Promise<void> {
    try {
      const pagina = await this.api.invoke(listarUsuario, { size: 200 });
      this.nomes.update((n) => ({
        ...n,
        ...Object.fromEntries(pagina.content.map((u) => [u.id, u.nome])),
      }));
    } catch {
      // Sem os nomes, os cartões mostram só o seu.
    }
  }

  private tratarErro(erro: unknown): void {
    const { codigo, status, detail } = lerProblema(erro);
    if (codigo === 'transicao-de-status-invalida') {
      this.avisos.open(
        'Esta ação não está disponível no status atual. A tela foi atualizada.',
        undefined,
        { duration: 5000 },
      );
      void this.carregar();
      return;
    }
    this.avisos.open(
      status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
      undefined,
      { duration: 5000 },
    );
  }
}
