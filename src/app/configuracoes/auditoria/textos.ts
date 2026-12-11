import { ConsultarAuditoria$Params } from '../../api/fn/auditoria/consultar-auditoria';

export type Acao = NonNullable<ConsultarAuditoria$Params['acao']>;
export type Entidade = NonNullable<ConsultarAuditoria$Params['entidade']>;

/** Verbo e objeto de cada ação: "Rafael **editou o processo** 0001234-91…". */
export const ACOES: Record<Acao, string> = {
  ESCRITORIO_CADASTRADO: 'cadastrou o escritório',
  ESCRITORIO_ALTERADO: 'alterou o escritório',
  USUARIO_CADASTRADO: 'cadastrou o usuário',
  USUARIO_ALTERADO: 'editou o usuário',
  USUARIO_GRUPO_ALTERADO: 'trocou o grupo do usuário',
  USUARIO_PERMISSOES_ALTERADAS: 'alterou as permissões do usuário',
  USUARIO_DESATIVADO: 'desativou o usuário',
  USUARIO_REATIVADO: 'reativou o usuário',
  GRUPO_CRIADO: 'criou o grupo',
  GRUPO_RENOMEADO: 'renomeou o grupo',
  GRUPO_PERMISSOES_ALTERADAS: 'alterou as permissões do grupo',
  GRUPO_EXCLUIDO: 'excluiu o grupo',
  CLIENTE_CADASTRADO: 'cadastrou o cliente',
  CLIENTE_ALTERADO: 'editou o cliente',
  CLIENTE_DESATIVADO: 'desativou o cliente',
  CLIENTE_REATIVADO: 'reativou o cliente',
  CLIENTE_EXCLUIDO: 'excluiu o cliente',
  PROCESSO_CADASTRADO: 'cadastrou o processo',
  PROCESSO_ALTERADO: 'editou o processo',
  PROCESSO_STATUS_ALTERADO: 'mudou a situação do processo',
  PROCESSO_EXCLUIDO: 'excluiu o processo',
  PROCESSO_CLIENTES_ALTERADOS: 'alterou os clientes do processo',
  PROCESSO_ADVOGADOS_ALTERADOS: 'alterou os advogados do processo',
  PROCESSO_PARTE_ADICIONADA: 'adicionou uma parte ao processo',
  PROCESSO_PARTE_ALTERADA: 'editou uma parte do processo',
  PROCESSO_PARTE_REMOVIDA: 'removeu uma parte do processo',
  MOVIMENTACAO_REGISTRADA: 'registrou uma movimentação',
  MOVIMENTACAO_ALTERADA: 'editou uma movimentação',
  MOVIMENTACAO_REMOVIDA: 'removeu uma movimentação',
  PRAZO_REGISTRADO: 'registrou um prazo',
  PRAZO_ALTERADO: 'editou um prazo',
  PRAZO_STATUS_ALTERADO: 'mudou a situação de um prazo',
  PRAZO_REMOVIDO: 'removeu um prazo',
  AUDIENCIA_AGENDADA: 'agendou uma audiência',
  AUDIENCIA_ALTERADA: 'editou uma audiência',
  AUDIENCIA_STATUS_ALTERADO: 'mudou a situação de uma audiência',
  AUDIENCIA_REMOVIDA: 'removeu uma audiência',
  ATIVIDADE_CRIADA: 'criou a atividade',
  ATIVIDADE_ALTERADA: 'editou a atividade',
  ATIVIDADE_EXCLUIDA: 'excluiu a atividade',
  ATIVIDADE_DELEGADA: 'delegou a atividade',
  ATIVIDADE_STATUS_ALTERADO: 'mudou a situação da atividade',
  ATIVIDADE_ASSUMIDA: 'assumiu a atividade',
  ATIVIDADE_COMENTADA: 'comentou a atividade',
  EQUIPE_CRIADA: 'criou a equipe',
  EQUIPE_ALTERADA: 'editou a equipe',
  EQUIPE_MEMBROS_ALTERADOS: 'alterou os membros da equipe',
  EQUIPE_EXCLUIDA: 'excluiu a equipe',
  HONORARIO_REGISTRADO: 'registrou o honorário',
  HONORARIO_ALTERADO: 'editou o honorário',
  HONORARIO_EXCLUIDO: 'excluiu o honorário',
  CONTA_RECEBER_REGISTRADA: 'registrou a conta a receber',
  CONTA_RECEBER_ALTERADA: 'editou a conta a receber',
  CONTA_RECEBER_CANCELADA: 'cancelou a conta a receber',
  CONTA_RECEBER_EXCLUIDA: 'excluiu a conta a receber',
  CONTA_PAGAR_REGISTRADA: 'registrou a conta a pagar',
  CONTA_PAGAR_ALTERADA: 'editou a conta a pagar',
  CONTA_PAGAR_CANCELADA: 'cancelou a conta a pagar',
  CONTA_PAGAR_EXCLUIDA: 'excluiu a conta a pagar',
  RECEBIMENTO_REGISTRADO: 'registrou um recebimento',
  RECEBIMENTO_ESTORNADO: 'estornou um recebimento',
  PAGAMENTO_REGISTRADO: 'registrou um pagamento',
  PAGAMENTO_ESTORNADO: 'estornou um pagamento',
  RECEITA_REGISTRADA: 'registrou a receita',
  RECEITA_ALTERADA: 'editou a receita',
  RECEITA_EXCLUIDA: 'excluiu a receita',
  DESPESA_REGISTRADA: 'registrou a despesa',
  DESPESA_ALTERADA: 'editou a despesa',
  DESPESA_EXCLUIDA: 'excluiu a despesa',
  CATEGORIA_CRIADA: 'criou a categoria',
  CATEGORIA_RENOMEADA: 'renomeou a categoria',
  CATEGORIA_EXCLUIDA: 'excluiu a categoria',
  CENTRO_CUSTO_CRIADO: 'criou o centro de custo',
  CENTRO_CUSTO_RENOMEADO: 'renomeou o centro de custo',
  CENTRO_CUSTO_EXCLUIDO: 'excluiu o centro de custo',
  CONTRATO_REGISTRADO: 'registrou o contrato',
  CONTRATO_ALTERADO: 'editou o contrato',
  CONTRATO_STATUS_ALTERADO: 'mudou a situação do contrato',
  CONTRATO_EXCLUIDO: 'excluiu o contrato',
  DOCUMENTO_ANEXADO: 'anexou o documento',
  DOCUMENTO_EXCLUIDO: 'excluiu o documento',
  PORTABILIDADE_SOLICITADA: 'pediu uma exportação dos dados',
  PORTABILIDADE_BAIXADA: 'baixou uma exportação dos dados',
};

export const ENTIDADES: Record<Entidade, string> = {
  ESCRITORIO: 'Escritório',
  USUARIO: 'Usuários',
  GRUPO: 'Grupos',
  CLIENTE: 'Clientes',
  PROCESSO: 'Processos',
  ATIVIDADE: 'Atividades',
  EQUIPE: 'Equipes',
  HONORARIO: 'Honorários',
  CONTA_RECEBER: 'Contas a receber',
  CONTA_PAGAR: 'Contas a pagar',
  RECEITA: 'Receitas',
  DESPESA: 'Despesas',
  CATEGORIA: 'Categorias',
  CENTRO_CUSTO: 'Centros de custo',
  CONTRATO: 'Contratos',
  DOCUMENTO: 'Documentos',
  PORTABILIDADE: 'Exportações',
};

/** Ficha de cada entidade, para o link do registro. */
const FICHAS: Partial<Record<string, string>> = {
  CLIENTE: '/clientes',
  PROCESSO: '/processos',
  ATIVIDADE: '/atividades',
  CONTRATO: '/financeiro/contratos',
  HONORARIO: '/financeiro/honorarios',
  CONTA_RECEBER: '/financeiro/a-receber',
  CONTA_PAGAR: '/financeiro/a-pagar',
  USUARIO: '/configuracoes/usuarios',
};

export const ficha = (entidade: string, id: string) =>
  FICHAS[entidade] ? [FICHAS[entidade], id] : null;

export const acao = (codigo: string) =>
  ACOES[codigo as Acao] ?? codigo.toLowerCase().replaceAll('_', ' ');

type Dados = Record<string, unknown> | null;

/** O que identifica o registro: nome, número CNJ ou título, se vierem nos dados. */
export function identificacao(antes: Dados, depois: Dados): string | undefined {
  for (const dados of [depois, antes])
    for (const campo of ['nome', 'numeroCnj', 'titulo'])
      if (typeof dados?.[campo] === 'string') return dados[campo] as string;
  return undefined;
}

// shortcut: só os campos mais comuns têm rótulo próprio; os demais saem do camelCase sem acento.
const CAMPOS: Record<string, string> = {
  nome: 'Nome',
  email: 'E-mail',
  numeroCnj: 'Número CNJ',
  titulo: 'Título',
  descricao: 'Descrição',
  status: 'Situação',
  ativo: 'Ativo',
  grupoId: 'Grupo',
  responsavelId: 'Responsável',
  equipeId: 'Equipe',
  membroIds: 'Membros',
  permissoes: 'Permissões',
  concedidas: 'Concedidas',
  revogadas: 'Revogadas',
  telefones: 'Telefones',
  endereco: 'Endereço',
  observacoes: 'Observações',
  valor: 'Valor',
  vencimento: 'Vencimento',
  proprietario: 'Proprietário',
};

export const rotuloDoCampo = (campo: string) =>
  CAMPOS[campo] ??
  campo
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (l) => l.toUpperCase())
    .replace(/ (\w)/g, (_, l) => ' ' + l.toLowerCase());

const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** Valor legível, sem JSON cru; ids de usuário viram nomes. */
export function legivel(valor: unknown, nomes: ReadonlyMap<string, string>): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (Array.isArray(valor))
    return valor.length ? valor.map((v) => legivel(v, nomes)).join(', ') : '—';
  if (typeof valor === 'object')
    return Object.entries(valor)
      .map(([k, v]) => `${rotuloDoCampo(k)}: ${legivel(v, nomes)}`)
      .join('; ');
  const texto = String(valor);
  if (nomes.has(texto)) return nomes.get(texto)!;
  if (/^\d{4}-\d{2}-\d{2}T/.test(texto)) return dataHora.format(new Date(texto));
  const data = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  return data ? `${data[3]}/${data[2]}/${data[1]}` : texto;
}

export interface Diferenca {
  campo: string;
  antes: string;
  depois: string;
}

/** Só os campos que mudaram, na ordem em que aparecem. */
export function diferencas(
  antes: Dados,
  depois: Dados,
  nomes: ReadonlyMap<string, string>,
): Diferenca[] {
  const campos = [...new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})])];
  return campos
    .filter((c) => JSON.stringify(antes?.[c]) !== JSON.stringify(depois?.[c]))
    .map((c) => ({
      campo: rotuloDoCampo(c),
      antes: legivel(antes?.[c], nomes),
      depois: legivel(depois?.[c], nomes),
    }));
}
