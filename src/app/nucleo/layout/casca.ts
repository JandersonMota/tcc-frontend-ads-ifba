import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, fromEvent, interval, map, merge } from 'rxjs';
import { NaoLidas } from '../../notificacoes/nao-lidas';
import { PerfilResponse } from '../../api/models/perfil-response';
import { PROPRIETARIO, tem } from '../sessao/permissao.guard';
import { Sessao } from '../sessao/sessao';
import { BuscaGlobal } from './busca-global';

export interface Item {
  rota: string;
  rotulo: string;
  icone: string;
  /** Permissão para ver; sem ela o item some. Ausente: todo usuário logado vê. */
  permissao?: string;
}

/** Menu lateral (docs/ux-ui/02 §2); as permissões são as do permissaoGuard. */
export const SECOES: Item[] = [
  { rota: '/painel', rotulo: 'Painel', icone: 'dashboard' },
  { rota: '/agenda', rotulo: 'Agenda', icone: 'event', permissao: 'PROCESSO_VISUALIZAR' },
  {
    rota: '/atividades',
    rotulo: 'Atividades',
    icone: 'task_alt',
    permissao: 'ATIVIDADE_VISUALIZAR',
  },
  { rota: '/clientes', rotulo: 'Clientes', icone: 'people', permissao: 'CLIENTE_VISUALIZAR' },
  { rota: '/processos', rotulo: 'Processos', icone: 'gavel', permissao: 'PROCESSO_VISUALIZAR' },
  {
    rota: '/financeiro',
    rotulo: 'Financeiro',
    icone: 'payments',
    permissao: 'FINANCEIRO_VISUALIZAR',
  },
];

export const CONFIGURACOES: Item[] = [
  { rota: '/configuracoes/escritorio', rotulo: 'Escritório', icone: 'business' },
  {
    rota: '/configuracoes/usuarios',
    rotulo: 'Usuários',
    icone: 'group',
    permissao: 'USUARIO_VISUALIZAR',
  },
  {
    rota: '/configuracoes/grupos',
    rotulo: 'Grupos e permissões',
    icone: 'admin_panel_settings',
    permissao: 'USUARIO_GERENCIAR',
  },
  {
    rota: '/configuracoes/equipes',
    rotulo: 'Equipes',
    icone: 'groups',
    permissao: 'ATIVIDADE_VISUALIZAR',
  },
  {
    rota: '/configuracoes/financeiro',
    rotulo: 'Categorias e centros de custo',
    icone: 'sell',
    permissao: 'FINANCEIRO_VISUALIZAR',
  },
  {
    rota: '/configuracoes/auditoria',
    rotulo: 'Auditoria',
    icone: 'history',
    permissao: 'AUDITORIA_VISUALIZAR',
  },
  {
    rota: '/configuracoes/dados',
    rotulo: 'Dados do escritório',
    icone: 'cloud_download',
    permissao: PROPRIETARIO,
  },
];

/** No celular, as consultas rápidas do fórum ficam na barra inferior (Fitts: polegar). */
const RAPIDAS = ['/painel', '/atividades', '/agenda'];

export const visiveis = (itens: Item[], perfil: PerfilResponse | null) =>
  itens.filter((i) => !i.permissao || (perfil !== null && tem(perfil, i.permissao)));

/**
 * Casca da área autenticada (docs/ux-ui/02 §2): cabeçalho utilitário (marca, busca, sino, conta)
 * e menu lateral. Abaixo de 600 px o menu vira gaveta e Painel, Atividades e Agenda vão para a
 * barra inferior.
 */
@Component({
  selector: 'app-casca',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatSidenavModule,
    BuscaGlobal,
  ],
  templateUrl: './casca.html',
  styleUrl: './casca.scss',
})
export class Casca {
  readonly sessao = inject(Sessao);
  readonly naoLidas = inject(NaoLidas);
  private readonly gaveta = viewChild.required<MatSidenav>('gaveta');

  readonly estreito = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 599.98px)')
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  readonly secoes = computed(() => visiveis(SECOES, this.sessao.perfil()));
  readonly configuracoes = computed(() => visiveis(CONFIGURACOES, this.sessao.perfil()));
  readonly rapidas = computed(() => this.secoes().filter((i) => RAPIDAS.includes(i.rota)));

  constructor() {
    // Sino (docs/ux-ui/09 §2): a cada navegação, a cada 60 s com a aba visível e ao voltar à aba.
    void this.naoLidas.atualizar();
    const visivel = () => document.visibilityState === 'visible';
    merge(
      inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd)),
      interval(60_000).pipe(filter(visivel)),
      fromEvent(document, 'visibilitychange').pipe(filter(visivel)),
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.naoLidas.atualizar());
    // Sem perfil, o cabeçalho só não mostra o nome; cada tela trata o próprio erro.
    this.sessao.carregarPerfil().catch(() => undefined);
  }

  /** Na gaveta do celular, escolher um item fecha o menu. */
  fecharSeEstreito(): void {
    if (this.estreito()) void this.gaveta().close();
  }
}
