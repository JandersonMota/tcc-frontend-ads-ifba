import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSidenav } from '@angular/material/sidenav';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { PerfilResponse } from '../../api/models/perfil-response';
import { NaoLidas } from '../../notificacoes/nao-lidas';
import { Sessao } from '../sessao/sessao';
import { Atalhos } from './atalhos';
import { CHAVE_ATALHOS, Preferencias } from './preferencias';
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

    // No computador não há botão "Menu" para reabrir: Esc não pode fechar o menu lateral.
    const lateral = tela.debugElement.query(By.directive(MatSidenav));
    lateral.nativeElement.dispatchEvent(
      new KeyboardEvent('keydown', { keyCode: 27 } as KeyboardEventInit),
    );
    expect(lateral.injector.get(MatSidenav).opened).toBe(true);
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

  it('atalhos: "?" mostra a lista, "g" + "c" vai para Clientes, "n" aciona o Novo da tela', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(Sessao).perfil.set(perfil(['CLIENTE_VISUALIZAR']));
    const tela = TestBed.createComponent(Casca);
    tela.detectChanges();
    const casca = tela.componentInstance;
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const tecla = (key: string, alvo: EventTarget = document.body) => {
      const evento = new KeyboardEvent('keydown', { key, cancelable: true });
      Object.defineProperty(evento, 'target', { value: alvo });
      casca.atalho(evento);
      return evento;
    };

    tecla('g');
    tecla('f'); // sem FINANCEIRO_VISUALIZAR: não vai
    tecla('g');
    tecla('c');
    expect(navegar.mock.calls).toEqual([['/clientes']]);
    tecla('c'); // sem o "g" antes, nada
    expect(navegar).toHaveBeenCalledTimes(1);

    const novo = document.createElement('button');
    novo.dataset['atalho'] = 'n';
    const clique = vi.fn();
    novo.addEventListener('click', clique);
    tela.nativeElement.querySelector('main').appendChild(novo);
    tecla('n', document.createElement('input')); // digitando: não é atalho
    expect(clique).not.toHaveBeenCalled();
    tecla('n');
    expect(clique).toHaveBeenCalledTimes(1);

    const abrir = vi.spyOn(TestBed.inject(MatDialog), 'open');
    expect(tecla('?').defaultPrevented).toBe(true);
    expect(abrir).toHaveBeenCalledWith(Atalhos, { maxWidth: 480 });

    // Desligados no perfil (WCAG 2.1.4): nenhuma tecla age.
    TestBed.inject(Preferencias).escolherAtalhos(false);
    localStorage.removeItem(CHAVE_ATALHOS);
    expect(tecla('?').defaultPrevented).toBe(false);
    tecla('n');
    expect(clique).toHaveBeenCalledTimes(1);
  });
});
