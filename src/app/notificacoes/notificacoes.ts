import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../api/api';
import { excluirNotificacao } from '../api/fn/notificacoes/excluir-notificacao';
import { listarNotificacao } from '../api/fn/notificacoes/listar-notificacao';
import { marcarComoLida } from '../api/fn/notificacoes/marcar-como-lida';
import { marcarTodasComoLidas } from '../api/fn/notificacoes/marcar-todas-como-lidas';
import { NotificacaoResponse } from '../api/models/notificacao-response';
import { ERRO_DE_REDE, lerProblema } from '../nucleo/http/problema';
import { NaoLidas } from './nao-lidas';

type Filtro = 'nao-lidas' | 'todas';
// shortcut: uma página de 100; paginar se alguém acumular mais (lidas somem em 90 dias).
const TAMANHO = 100;

const ICONE: Record<string, string> = {
  ATIVIDADE_DELEGADA: 'forward',
  ATIVIDADE_NA_FILA_DA_EQUIPE: 'groups',
  ATIVIDADE_COMENTADA: 'chat',
  PRAZO_ATRIBUIDO: 'event',
  AUDIENCIA_ATRIBUIDA: 'gavel',
  AUDIENCIA_REDESIGNADA: 'update',
};

/** Para onde a notificação leva (notificacoes-e-perfil §1): a atividade ou os prazos do processo. */
export function destino(n: NotificacaoResponse): { link: string[]; aba?: string } {
  return n.entidade === 'PROCESSO'
    ? { link: ['/processos', n.entidadeId], aba: 'prazos' }
    : {
        link: ['/atividades', n.entidadeId],
        aba: n.tipo === 'ATIVIDADE_COMENTADA' ? 'comentarios' : undefined,
      };
}

/** "agora", "há 5 min", "há 3 h", "há 2 dias" (a data completa fica no title). */
export function haQuanto(agora: Date, quando: string): string {
  const minutos = Math.floor((agora.getTime() - new Date(quando).getTime()) / 60_000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 24 * 60) return `há ${Math.floor(minutos / 60)} h`;
  const dias = Math.floor(minutos / (24 * 60));
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`;
}

export interface GrupoDoDia {
  titulo: string;
  itens: NotificacaoResponse[];
}

/** Agrupa por dia local (Hoje, Ontem, dd/mm/aaaa), mantendo a ordem da API (mais recente primeiro). */
export function porDia(lista: NotificacaoResponse[], agora: Date): GrupoDoDia[] {
  const dia = (d: Date) => d.toLocaleDateString('sv-SE');
  const hoje = dia(agora);
  const ontem = dia(new Date(agora.getTime() - 86_400_000));
  const grupos: GrupoDoDia[] = [];
  for (const n of lista) {
    const d = dia(new Date(n.ocorridaEm));
    const titulo = d === hoje ? 'Hoje' : d === ontem ? 'Ontem' : d.split('-').reverse().join('/');
    const ultimo = grupos.at(-1);
    if (ultimo?.titulo === titulo) ultimo.itens.push(n);
    else grupos.push({ titulo, itens: [n] });
  }
  return grupos;
}

/** Central de notificações (T31, HU34), especificada em docs/ux-ui/05-telas/notificacoes-e-perfil.md §1. */
@Component({
  selector: 'app-notificacoes',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatMenuModule,
  ],
  templateUrl: './notificacoes.html',
  styleUrl: './notificacoes.scss',
})
export class Notificacoes {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);
  readonly naoLidas = inject(NaoLidas);

  /** ?filtro=todas; o padrão são as não lidas. */
  readonly filtro = input<Filtro, string | undefined>('nao-lidas', {
    transform: (v) => (v === 'todas' ? 'todas' : 'nao-lidas'),
  });

  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly grupos = signal<GrupoDoDia[]>([]);
  readonly agora = signal(new Date());
  readonly ICONE = ICONE;
  readonly destino = destino;
  readonly haQuanto = haQuanto;
  private pedido = 0;

  constructor() {
    effect(() => {
      const filtro = this.filtro();
      untracked(() => this.carregar(filtro));
    });
  }

  async carregar(filtro = this.filtro()): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const pagina = await this.api.invoke(listarNotificacao, {
        ...(filtro === 'nao-lidas' ? { lida: false } : {}),
        size: TAMANHO,
      });
      if (pedido !== this.pedido) return;
      const agora = new Date();
      this.agora.set(agora);
      this.grupos.set(porDia(pagina.content, agora));
      this.estado.set('pronto');
    } catch {
      if (pedido === this.pedido) this.estado.set('erro');
    }
    void this.naoLidas.atualizar();
  }

  mudarFiltro(filtro: Filtro): void {
    this.router.navigate([], {
      queryParams: { filtro: filtro === 'todas' ? 'todas' : null },
      replaceUrl: true,
    });
  }

  /** Ao abrir pelo link: marca como lida sem segurar a navegação. */
  abrir(n: NotificacaoResponse): void {
    if (!n.lida) void this.marcar(n, false);
  }

  async marcar(n: NotificacaoResponse, recarregar = true): Promise<void> {
    try {
      await this.api.invoke(marcarComoLida, { id: n.id });
      if (recarregar) await this.carregar();
      else void this.naoLidas.atualizar();
    } catch (erro) {
      if (recarregar) this.avisarErro(erro);
    }
  }

  async marcarTodas(): Promise<void> {
    try {
      await this.api.invoke(marcarTodasComoLidas, {});
      this.avisos.open('Todas as notificações foram marcadas como lidas.', undefined, {
        duration: 5000,
      });
      await this.carregar();
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  async excluir(n: NotificacaoResponse): Promise<void> {
    try {
      await this.api.invoke(excluirNotificacao, { id: n.id });
      this.avisos.open('Notificação excluída.', undefined, { duration: 5000 });
      await this.carregar();
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  temNaoLida(): boolean {
    return this.grupos().some((g) => g.itens.some((n) => !n.lida));
  }

  private avisarErro(erro: unknown): void {
    const { status, detail } = lerProblema(erro);
    this.avisos.open(
      status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
      undefined,
      { duration: 5000 },
    );
  }
}
