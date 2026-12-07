import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { Sessao } from '../sessao/sessao';

/**
 * Põe o token da sessão nas chamadas à API. Um 401 numa chamada autenticada quer dizer
 * sessão vencida ou revogada: encerra e leva ao login (as rotas de autenticação tratam o próprio 401).
 */
export const autenticacaoInterceptor: HttpInterceptorFn = (requisicao, proximo) => {
  const sessao = inject(Sessao);
  const token = sessao.token();
  if (!token || !requisicao.url.startsWith('/api')) return proximo(requisicao);

  return proximo(requisicao.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    tap({
      error: (erro) => {
        if (
          erro instanceof HttpErrorResponse &&
          erro.status === 401 &&
          !requisicao.url.startsWith('/api/autenticacao/')
        ) {
          sessao.expirar();
        }
      },
    }),
  );
};
