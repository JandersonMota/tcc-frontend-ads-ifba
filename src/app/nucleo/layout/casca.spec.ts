import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PerfilResponse } from '../../api/models/perfil-response';
import { NaoLidas } from '../../notificacoes/nao-lidas';
import { Sessao } from '../sessao/sessao';
import { CONFIGURACOES, Casca, SECOES, visiveis } from './casca';

const perfil = (permissoes: string[], proprietario = false): PerfilResponse => ({
  id: 'u0',
  nome: 'Bruno',
  email: 'b@x.br',
  escritorioId: 'x',
  proprietario,
  permissoes,
});
const rotulos = (itens: { rotulo: string }[]) => itens.map((i) => i.rotulo);

describe('Casca', () => {
  it('mostra no menu só o que a pessoa pode ver', () => {
    expect(rotulos(visiveis(SECOES, perfil(['CLIENTE_VISUALIZAR'])))).toEqual([
      'Painel',
      'Clientes',
    ]);
    expect(rotulos(visiveis(CONFIGURACOES, perfil([])))).toEqual(['Escritório']);
    expect(rotulos(visiveis(CONFIGURACOES, perfil([], true)))).toEqual([
      'Escritório',
      'Dados do escritório',
    ]);
    expect(rotulos(visiveis(SECOES, null))).toEqual(['Painel']);
  });

  it('desenha o menu lateral com as seções e as configurações', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(Sessao).perfil.set(perfil(['PROCESSO_VISUALIZAR', 'AUDITORIA_VISUALIZAR']));
    const tela = TestBed.createComponent(Casca);
    tela.detectChanges();
    await tela.whenStable();
    const links = [...tela.nativeElement.querySelectorAll('nav[aria-label="Seções"] a')].map((a) =>
      (a as HTMLElement).getAttribute('href'),
    );
    expect(links).toEqual([
      '/painel',
      '/agenda',
      '/processos',
      '/configuracoes/escritorio',
      '/configuracoes/auditoria',
    ]);
    expect(tela.nativeElement.querySelector('.barra-inferior')).toBeNull();
  });

  it('atualiza o sino a cada 60 s e ao voltar à aba', async () => {
    vi.useFakeTimers();
    try {
      TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      });
      const http = TestBed.inject(HttpTestingController);
      TestBed.inject(Sessao).perfil.set(perfil([]));
      TestBed.createComponent(Casca);
      const contagem = (r: { url: string }) => r.url.endsWith('/api/notificacoes/contagem');
      http.expectOne(contagem).flush({ naoLidas: 0 });

      await vi.advanceTimersByTimeAsync(60_000);
      http.expectOne(contagem).flush({ naoLidas: 2 });
      await vi.advanceTimersByTimeAsync(0);
      expect(TestBed.inject(NaoLidas).total()).toBe(2);

      document.dispatchEvent(new Event('visibilitychange'));
      http.expectOne(contagem).flush({ naoLidas: 3 });
    } finally {
      vi.useRealTimers();
    }
  });
});
