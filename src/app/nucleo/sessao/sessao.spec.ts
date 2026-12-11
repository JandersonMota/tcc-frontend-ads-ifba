import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Subject, firstValueFrom } from 'rxjs';
import { autenticacaoInterceptor } from '../http/autenticacao.interceptor';
import { Sessao } from './sessao';

const MINUTO = 60_000;

describe('Sessao (renovação deslizante)', () => {
  let sessao: Sessao;
  let http: HttpTestingController;
  let abrirAviso: ReturnType<typeof vi.fn>;
  let acaoDoAviso: Subject<void>;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    sessionStorage.clear();
    acaoDoAviso = new Subject<void>();
    abrirAviso = vi.fn(() => ({ onAction: () => acaoDoAviso, dismiss: vi.fn() }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacaoInterceptor])),
        provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: { open: abrirAviso } },
      ],
    });
    sessao = TestBed.inject(Sessao);
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    sessao.iniciar({ token: 't1', tipo: 'Bearer', expiraEm: 15 * 60 });
  });

  afterEach(() => {
    sessao.encerrar();
    http.verify();
    vi.useRealTimers();
  });

  /** Avança o relógio e deixa as promessas pendentes andarem. */
  async function passar(ms: number) {
    await vi.advanceTimersByTimeAsync(ms);
  }

  it('renova sozinha, 2 minutos antes do fim, se a pessoa usou a tela', async () => {
    document.dispatchEvent(new KeyboardEvent('keydown'));
    await passar(13 * MINUTO);

    const requisicao = http.expectOne('/api/autenticacao/renovar');
    expect(requisicao.request.headers.get('Authorization')).toBe('Bearer t1');
    requisicao.flush({ token: 't2', tipo: 'Bearer', expiraEm: 15 * 60 });
    await passar(0);

    expect(sessao.token()).toBe('t2');
    expect(abrirAviso).not.toHaveBeenCalled();
  });

  it('sem uso, não renova: avisa e oferece continuar conectado', async () => {
    await passar(13 * MINUTO);

    http.expectNone('/api/autenticacao/renovar');
    expect(abrirAviso).toHaveBeenCalledWith(
      'Sua sessão termina em 2 minutos por falta de uso.',
      'Continuar conectado',
      expect.anything(),
    );

    acaoDoAviso.next();
    http
      .expectOne('/api/autenticacao/renovar')
      .flush({ token: 't2', tipo: 'Bearer', expiraEm: 900 });
    await passar(0);
    expect(sessao.token()).toBe('t2');
  });

  it('sem uso até o fim, encerra e leva ao login guardando a rota', async () => {
    await passar(15 * MINUTO);

    expect(sessao.token()).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/entrar'], {
      queryParams: { voltar: '/', motivo: 'sessao-expirada' },
    });
  });

  it('no limite de 12 horas, avisa para salvar em vez de oferecer renovar', async () => {
    document.dispatchEvent(new KeyboardEvent('keydown'));
    await passar(13 * MINUTO);
    http
      .expectOne('/api/autenticacao/renovar')
      .flush({ type: '/problemas/sessao-expirada' }, { status: 401, statusText: 'Unauthorized' });
    await passar(0);

    expect(sessao.token()).toBe('t1'); // o token atual vale até o fim
    expect(abrirAviso.mock.calls[0][0]).toContain('limite de 12 horas');
  });

  it('faz uma renovação por vez (o token antigo é de uso único)', async () => {
    const primeira = sessao.renovar();
    const segunda = sessao.renovar();

    http
      .expectOne('/api/autenticacao/renovar')
      .flush({ token: 't2', tipo: 'Bearer', expiraEm: 900 });
    expect(await primeira).toBe(true);
    expect(await segunda).toBe(true);
  });

  it('um 401 numa chamada da API encerra a sessão', async () => {
    const chamada = firstValueFrom(TestBed.inject(HttpClient).get('/api/clientes')).catch(
      () => null,
    );
    http
      .expectOne('/api/clientes')
      .flush({ type: '/problemas/nao-autenticado' }, { status: 401, statusText: 'Unauthorized' });
    await chamada;

    expect(sessao.token()).toBeNull();
    expect(navegar).toHaveBeenCalled();
  });
});
