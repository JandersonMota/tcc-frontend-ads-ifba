/** Áreas e ações em linguagem natural, na ordem do catálogo do backend (Permissao.java). */
export const AREAS: [string, [string, string][]][] = [
  ['Painel', [['DASHBOARD_VISUALIZAR', 'ver']]],
  [
    'Clientes',
    [
      ['CLIENTE_VISUALIZAR', 'ver'],
      ['CLIENTE_CRIAR', 'criar'],
      ['CLIENTE_EDITAR', 'editar'],
      ['CLIENTE_EXCLUIR', 'excluir'],
    ],
  ],
  [
    'Processos',
    [
      ['PROCESSO_VISUALIZAR', 'ver'],
      ['PROCESSO_CRIAR', 'criar'],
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
  // Ver as equipes vem de ATIVIDADE_VISUALIZAR.
  [
    'Equipes',
    [
      ['EQUIPE_CRIAR', 'criar'],
      ['EQUIPE_EDITAR', 'editar'],
      ['EQUIPE_EXCLUIR', 'excluir'],
      ['EQUIPE_MEMBROS_DEFINIR', 'definir os membros'],
    ],
  ],
  [
    'Financeiro',
    [
      ['FINANCEIRO_VISUALIZAR', 'ver'],
      ['FINANCEIRO_CRIAR', 'criar'],
      ['FINANCEIRO_EDITAR', 'editar'],
      ['FINANCEIRO_EXCLUIR', 'excluir'],
      ['FINANCEIRO_PAGAMENTO_REGISTRAR', 'registrar pagamentos'],
    ],
  ],
  [
    'Usuários',
    [
      ['USUARIO_VISUALIZAR', 'ver'],
      ['USUARIO_CRIAR', 'criar'],
      ['USUARIO_EDITAR', 'editar'],
      ['USUARIO_GRUPO_TROCAR', 'trocar o grupo'],
      // Usuário não é excluído: é desativado (e reativado).
      ['USUARIO_DESATIVAR', 'desativar'],
      ['USUARIO_PERMISSOES_CONFIGURAR', 'configurar grupos e permissões'],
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

/** "Clientes: ver, criar · Atividades: ver · sem acesso a Financeiro, Usuários". */
export function resumoDasPermissoes(codigos: string[]): string {
  const areas = permissoesPorArea(codigos);
  const com = areas.filter((a) => a.acoes.length).map((a) => `${a.area}: ${a.acoes.join(', ')}`);
  const sem = areas.filter((a) => !a.acoes.length).map((a) => a.area);
  if (!com.length) return 'Sem nenhuma permissão.';
  return [...com, ...(sem.length ? [`sem acesso a ${sem.join(', ')}`] : [])].join(' · ');
}

/** O que muda ao trocar de um conjunto de permissões para outro, por área. */
export function mudancaDePermissoes(
  antes: string[],
  depois: string[],
): { ganha: string[]; perde: string[] } {
  const porArea = (codigos: string[]) =>
    permissoesPorArea(codigos)
      .filter((a) => a.acoes.length)
      .map((a) => `${a.area}: ${a.acoes.join(', ')}`);
  return {
    ganha: porArea(depois.filter((c) => !antes.includes(c))),
    perde: porArea(antes.filter((c) => !depois.includes(c))),
  };
}
