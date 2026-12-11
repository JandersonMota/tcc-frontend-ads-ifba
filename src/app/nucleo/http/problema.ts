import { HttpErrorResponse } from '@angular/common/http';

/** Erro da API em Problem Details (RFC 9457), já com o código de `/problemas/<codigo>`. */
export interface Problema {
  status: number;
  codigo?: string;
  detail?: string;
  campos: { campo: string; mensagem: string }[];
  /** Segundos do cabeçalho Retry-After (429). */
  aguardarSegundos?: number;
}

export const ERRO_DE_REDE =
  'Não foi possível falar com o servidor. Verifique sua conexão e tente de novo.';

export function lerProblema(erro: unknown): Problema {
  if (!(erro instanceof HttpErrorResponse)) return { status: 0, campos: [] };
  const corpo = lerCorpo(erro.error);
  const retryAfter = Number(erro.headers.get('Retry-After'));
  return {
    status: erro.status,
    codigo: typeof corpo.type === 'string' ? corpo.type.split('/problemas/')[1] : undefined,
    detail: corpo.detail,
    campos: Array.isArray(corpo.campos) ? corpo.campos : [],
    aguardarSegundos: retryAfter > 0 ? retryAfter : undefined,
  };
}

/** Operações sem corpo de sucesso (DELETE, /desativar) pedem texto, e aí o Problem Details chega como string. */
function lerCorpo(corpo: unknown): { type?: unknown; detail?: string; campos?: unknown } {
  if (typeof corpo === 'string') {
    try {
      corpo = JSON.parse(corpo);
    } catch {
      return {};
    }
  }
  return typeof corpo === 'object' && corpo ? corpo : {};
}
