import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { exigida, permissaoGuard } from './permissao.guard';
import { Sessao } from './sessao';

describe('permissaoGuard', () => {
  it('sabe o que cada seção exige', () => {
    expect(exigida('/clientes/123/editar?aba=x')).toBe('CLIENTE_VISUALIZAR');
    expect(exigida('/configuracoes/financeiro')).toBe('FINANCEIRO_VISUALIZAR');
    expect(exigida('/financeiro/a-receber')).toBe('FINANCEIRO_VISUALIZAR');
    expect(exigida('/configuracoes/dados')).toBe('PROPRIETARIO');
    expect(exigida('/configuracoes/grupos')).toEqual([
      'USUARIO_GRUPO_TROCAR',
      'USUARIO_PERMISSOES_CONFIGURAR',
    ]);
    expect(exigida('/clientesx')).toBeUndefined();
    expect(exigida('/painel')).toBeUndefined();
    expect(exigida('/configuracoes/escritorio')).toBeUndefined();
  });

  it('manda para /sem-acesso quem não tem a permissão', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(Sessao).perfil.set({
      id: 'u0',
      nome: 'Bruno',
      email: 'b@x.br',
      escritorioId: 'x',
      proprietario: false,
      permissoes: ['CLIENTE_VISUALIZAR'],
    });
    const rodar = (url: string) =>
      TestBed.runInInjectionContext(() =>
        permissaoGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
      );
    expect(await rodar('/clientes/1')).toBe(true);
    const desvio = (await rodar('/financeiro/caixa')) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(desvio)).toBe('/sem-acesso');
    expect(await rodar('/configuracoes/dados')).toBeInstanceOf(UrlTree);
  });
});
