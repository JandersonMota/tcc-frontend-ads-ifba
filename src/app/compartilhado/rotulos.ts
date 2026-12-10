/** Valores da API → texto da interface (docs/ux-ui/07 §3) e família de cor (03 §5). */

export type Familia = 'neutro' | 'informacao' | 'sucesso' | 'alerta' | 'erro';

export const PRIORIDADE: Record<string, { rotulo: string; familia: Familia; icone: string }> = {
  ALTA: { rotulo: 'Alta', familia: 'erro', icone: 'keyboard_double_arrow_up' },
  MEDIA: { rotulo: 'Média', familia: 'alerta', icone: 'drag_handle' },
  BAIXA: { rotulo: 'Baixa', familia: 'neutro', icone: 'keyboard_double_arrow_down' },
};

export const STATUS_PROCESSO: Record<string, { rotulo: string; familia: Familia; icone: string }> =
  {
    ATIVO: { rotulo: 'Ativo', familia: 'sucesso', icone: 'check_circle' },
    SUSPENSO: { rotulo: 'Suspenso', familia: 'alerta', icone: 'pause_circle' },
    DESATIVADO: { rotulo: 'Desativado', familia: 'neutro', icone: 'block' },
  };

export const TIPO_AUDIENCIA: Record<string, string> = {
  CONCILIACAO: 'Conciliação',
  MEDIACAO: 'Mediação',
  INSTRUCAO: 'Instrução',
  JULGAMENTO: 'Julgamento',
  INSTRUCAO_E_JULGAMENTO: 'Instrução e julgamento',
  UNA: 'Una',
  JUSTIFICACAO: 'Justificação',
  OUTRA: 'Outra',
};

export const ESTADO_CIVIL: Record<string, string> = {
  SOLTEIRO: 'Solteiro(a)',
  CASADO: 'Casado(a)',
  SEPARADO: 'Separado(a)',
  DIVORCIADO: 'Divorciado(a)',
  VIUVO: 'Viúvo(a)',
  UNIAO_ESTAVEL: 'União estável',
};

/** Rótulo de um valor; um valor novo da API aparece como veio, em vez de sumir. */
export function rotulo(mapa: Record<string, string>, valor: string): string {
  return mapa[valor] ?? valor;
}

export const STATUS_ATIVIDADE: Record<string, { rotulo: string; familia: Familia; icone: string }> =
  {
    A_FAZER: { rotulo: 'A fazer', familia: 'neutro', icone: 'radio_button_unchecked' },
    EM_ANDAMENTO: { rotulo: 'Em andamento', familia: 'informacao', icone: 'pending' },
    REFAZER: { rotulo: 'Refazer', familia: 'alerta', icone: 'replay' },
    BLOQUEADA: { rotulo: 'Bloqueada', familia: 'erro', icone: 'block' },
    CONCLUIDA: { rotulo: 'Concluída', familia: 'sucesso', icone: 'check_circle' },
    CANCELADA: { rotulo: 'Cancelada', familia: 'neutro', icone: 'cancel' },
  };

export const STATUS_CONTA: Record<string, { rotulo: string; familia: Familia; icone: string }> = {
  ABERTA: { rotulo: 'Aberta', familia: 'informacao', icone: 'schedule' },
  ATRASADA: { rotulo: 'Atrasada', familia: 'erro', icone: 'warning' },
  PAGA: { rotulo: 'Paga', familia: 'sucesso', icone: 'check_circle' },
  CANCELADA: { rotulo: 'Cancelada', familia: 'neutro', icone: 'cancel' },
};

export const FORMA_PAGAMENTO: Record<string, string> = {
  PIX: 'Pix',
  BOLETO: 'Boleto',
  CARTAO: 'Cartão',
  DINHEIRO: 'Dinheiro',
  TRANSFERENCIA: 'Transferência',
};

export const TIPO_HONORARIO: Record<string, string> = {
  FIXO: 'Fixo',
  PARCELADO: 'Parcelado',
  POR_ETAPA: 'Por etapa',
};

export const STATUS_CONTRATO: Record<string, { rotulo: string; familia: Familia; icone: string }> =
  {
    VIGENTE: { rotulo: 'Vigente', familia: 'sucesso', icone: 'check_circle' },
    VENCIDO: { rotulo: 'Vencido', familia: 'erro', icone: 'warning' },
    ENCERRADO: { rotulo: 'Encerrado', familia: 'neutro', icone: 'task_alt' },
    CANCELADO: { rotulo: 'Cancelado', familia: 'neutro', icone: 'cancel' },
  };
