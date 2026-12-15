/** Uma linha da matriz recursos × ações (docs/ux-ui/05-telas/configuracoes.md §3). */
export interface Linha {
  recurso: string;
  ver?: string;
  criar?: string;
  editar?: string;
  excluir?: string;
  outras: [string, string][];
}

export const COLUNAS = [
  ['ver', 'Ver'],
  ['criar', 'Criar'],
  ['editar', 'Editar'],
  ['excluir', 'Excluir'],
] as const;

const crud = (recurso: string, prefixo: string, outras: [string, string][] = []): Linha => ({
  recurso,
  ver: `${prefixo}_VISUALIZAR`,
  criar: `${prefixo}_CRIAR`,
  editar: `${prefixo}_EDITAR`,
  excluir: `${prefixo}_EXCLUIR`,
  outras,
});

/** Todos os códigos de Permissao.java, cada um numa célula. */
export const MATRIZ: Linha[] = [
  crud('Clientes', 'CLIENTE'),
  crud('Processos', 'PROCESSO'),
  crud('Atividades', 'ATIVIDADE', [['ATIVIDADE_DELEGAR', 'Delegar']]),
  crud('Financeiro', 'FINANCEIRO', [['FINANCEIRO_PAGAMENTO_REGISTRAR', 'Registrar pagamento']]),
  // Ver as equipes vem de Atividades; editar inclui definir os membros.
  {
    recurso: 'Equipes',
    criar: 'EQUIPE_CRIAR',
    editar: 'EQUIPE_EDITAR',
    excluir: 'EQUIPE_EXCLUIR',
    outras: [],
  },
  // Usuário não é excluído: editar inclui trocar o grupo, desativar e reativar.
  {
    recurso: 'Usuários',
    ver: 'USUARIO_VISUALIZAR',
    criar: 'USUARIO_CRIAR',
    editar: 'USUARIO_EDITAR',
    outras: [],
  },
  { recurso: 'Painel', ver: 'DASHBOARD_VISUALIZAR', outras: [] },
  { recurso: 'Auditoria', ver: 'AUDITORIA_VISUALIZAR', outras: [] },
];

const codigosDa = (linha: Linha) =>
  [linha.ver, linha.criar, linha.editar, linha.excluir, ...linha.outras.map(([c]) => c)].filter(
    (c): c is string => !!c,
  );

/**
 * Marca ou desmarca uma célula respeitando a dependência do "Ver": qualquer outra ação marca o
 * Ver da linha, e desmarcar o Ver desmarca a linha inteira.
 */
export function marcar(
  atual: Set<string>,
  linha: Linha,
  codigo: string,
  marcado: boolean,
): Set<string> {
  const novo = new Set(atual);
  if (marcado) {
    novo.add(codigo);
    if (linha.ver) novo.add(linha.ver);
  } else if (codigo === linha.ver) {
    codigosDa(linha).forEach((c) => novo.delete(c));
  } else {
    novo.delete(codigo);
  }
  return novo;
}

/** Quantas células mudaram entre dois conjuntos. */
export function diferencas(a: Set<string>, b: Set<string>): number {
  return [...a].filter((c) => !b.has(c)).length + [...b].filter((c) => !a.has(c)).length;
}
