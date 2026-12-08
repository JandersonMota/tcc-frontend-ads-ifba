import { Routes } from '@angular/router';
import { autenticadoGuard } from './nucleo/sessao/autenticado.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'painel' },
  {
    path: 'entrar',
    title: 'Entrar · Juridora',
    loadComponent: () => import('./autenticacao/entrar/entrar').then((m) => m.Entrar),
  },
  {
    path: 'criar-conta',
    title: 'Criar conta · Juridora',
    loadComponent: () => import('./autenticacao/criar-conta/criar-conta').then((m) => m.CriarConta),
  },
  {
    path: 'painel',
    title: 'Painel · Juridora',
    canActivate: [autenticadoGuard],
    loadComponent: () => import('./painel/painel').then((m) => m.Painel),
  },
  { path: '**', redirectTo: 'painel' },
];
