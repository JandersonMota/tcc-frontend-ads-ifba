import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../api/api';
import { consultarEscritorio } from '../api/fn/escritorio/consultar-escritorio';
import { Sessao } from '../nucleo/sessao/sessao';

/** Áreas e ações em linguagem natural, na ordem do catálogo do backend (Permissao.java). */
const AREAS: [string, [string, string][]][] = [
  ['Painel', [['DASHBOARD_VISUALIZAR', 'ver']]],
  [
    'Clientes',
    [
      ['CLIENTE_VISUALIZAR', 'ver'],
      ['CLIENTE_CRIAR', 'cadastrar'],
      ['CLIENTE_EDITAR', 'editar'],
      ['CLIENTE_EXCLUIR', 'excluir'],
    ],
  ],
  [
    'Processos',
    [
      ['PROCESSO_VISUALIZAR', 'ver'],
      ['PROCESSO_CRIAR', 'cadastrar'],
      ['PROCESSO_EDITAR', 'editar'],
      ['PROCESSO_EXCLUIR', 'excluir'],
    ],
  ],
  [
    'Atividades',
    [
      ['ATIVIDADE_VISUALIZAR', 'ver'],
      ['ATIVIDADE_CRIAR', 'criar'],
      ['ATIVIDADE_EDITAR', 'editar'],
      ['ATIVIDADE_EXCLUIR', 'excluir'],
      ['ATIVIDADE_DELEGAR', 'delegar'],
    ],
  ],
  ['Equipes', [['EQUIPE_GERENCIAR', 'criar, editar e excluir']]],
  [
    'Financeiro',
    [
      ['FINANCEIRO_VISUALIZAR', 'ver'],
      ['FINANCEIRO_CRIAR', 'registrar'],
      ['FINANCEIRO_EDITAR', 'editar'],
      ['FINANCEIRO_EXCLUIR', 'excluir'],
      ['FINANCEIRO_PAGAMENTO_REGISTRAR', 'registrar pagamentos'],
    ],
  ],
  [
    'Usuários',
    [
      ['USUARIO_VISUALIZAR', 'ver'],
      ['USUARIO_GERENCIAR', 'gerenciar'],
    ],
  ],
  ['Auditoria', [['AUDITORIA_VISUALIZAR', 'ver']]],
];

/** O que a pessoa pode fazer em cada área; lista vazia quando não tem acesso. */
export function permissoesPorArea(codigos: string[]): { area: string; acoes: string[] }[] {
  return AREAS.map(([area, acoes]) => ({
    area,
    acoes: acoes.filter(([codigo]) => codigos.includes(codigo)).map(([, rotulo]) => rotulo),
  }));
}

/**
 * Meu perfil (T32, docs/ux-ui/05-telas/notificacoes-e-perfil.md §2): quem sou e o que posso fazer.
 * shortcut: sem as preferências de tema e densidade das tabelas; entram junto com o tema escuro.
 */
@Component({
  selector: 'app-perfil',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil {
  readonly sessao = inject(Sessao);
  private readonly api = inject(Api);
  readonly escritorio = signal<string | null>(null);
  readonly erro = signal(false);
  readonly permissoesPorArea = permissoesPorArea;

  constructor() {
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.erro.set(false);
    try {
      await this.sessao.carregarPerfil();
    } catch {
      this.erro.set(true);
      return;
    }
    // O nome do escritório é só contexto: sem ele, a tela continua útil.
    this.api
      .invoke(consultarEscritorio)
      .then((e) => this.escritorio.set(e.nome))
      .catch(() => undefined);
  }
}
