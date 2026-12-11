import { bloquear } from '../api/fn/atividades/bloquear';
import { cancelarAtividade } from '../api/fn/atividades/cancelar-atividade';
import { concluir } from '../api/fn/atividades/concluir';
import { desbloquear } from '../api/fn/atividades/desbloquear';
import { iniciar } from '../api/fn/atividades/iniciar';
import { reabrirAtividade } from '../api/fn/atividades/reabrir-atividade';
import { retomar } from '../api/fn/atividades/retomar';
import { AtividadeResponse } from '../api/models/atividade-response';

// Transições de status da atividade (docs/ux-ui/04 §5), usadas pela lista e pelo detalhe.

type Status = AtividadeResponse['status'];
export type Transicao =
  'iniciar' | 'concluir' | 'retomar' | 'desbloquear' | 'reabrir' | 'bloquear' | 'cancelar';

export const OPERACAO = {
  iniciar,
  concluir,
  retomar,
  desbloquear,
  reabrir: reabrirAtividade,
  bloquear,
  cancelar: cancelarAtividade,
};
export const ROTULO: Record<Transicao, string> = {
  iniciar: 'Iniciar',
  concluir: 'Concluir',
  retomar: 'Retomar',
  desbloquear: 'Desbloquear',
  reabrir: 'Reabrir',
  bloquear: 'Bloquear',
  cancelar: 'Cancelar',
};
export const FEITO: Record<Transicao, string> = {
  iniciar: 'Atividade iniciada.',
  concluir: 'Atividade concluída.',
  retomar: 'Atividade retomada.',
  desbloquear: 'Atividade desbloqueada.',
  reabrir: 'Atividade reaberta.',
  bloquear: 'Atividade bloqueada.',
  cancelar: 'Atividade cancelada.',
};
/** A transição que desfaz outra, quando existe (docs/ux-ui/04 §5). */
export const INVERSA: Partial<Record<Transicao, Transicao>> = {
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
