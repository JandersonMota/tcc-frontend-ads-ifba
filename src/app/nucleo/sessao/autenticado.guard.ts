import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sessao } from './sessao';

/** Sem sessão, manda para /entrar guardando a rota para voltar depois do login. */
export const autenticadoGuard: CanActivateFn = (_rota, estado) =>
  inject(Sessao).autenticado() ||
  inject(Router).createUrlTree(['/entrar'], { queryParams: { voltar: estado.url } });
