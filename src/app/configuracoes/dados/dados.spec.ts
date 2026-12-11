import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SolicitacaoResponse } from '../../api/models/solicitacao-response';
import { Dados, descricao, expiracao } from './dados';

const pedido = (dados: Partial<SolicitacaoResponse>): SolicitacaoResponse => ({
  id: 's1',
  tipo: 'EXPORTACAO',
  status: 'CONCLUIDA',
  formato: 'CSV',
  conjuntos: ['PROCESSOS', 'CLIENTES'],
  solicitadaEm: '2026-12-05T13:02:00Z',
  solicitadaPor: 'u0',
  iniciadaEm: null,
  concluidaEm: null,
  expiraEm: null,
  tamanho: null,
  sha256: null,
  erro: null,
  ...dados,
});
const pagina = (content: SolicitacaoResponse[]) => ({
  content,
  page: { number: 0, size: 10, totalElements: content.length, totalPages: 1 },
});
const lista = (r: { url: string; method: string }) =>
  r.method === 'GET' && r.url.endsWith('/api/portabilidade/solicitacoes');

describe('regras de dados do escritório', () => {
  it('descreve o pedido e o prazo', () => {
    expect(descricao(pedido({}))).toBe('Exportação CSV · Clientes, Processos');
    expect(descricao(pedido({ tipo: 'BACKUP' }))).toBe('Backup completo');
    const agora = Date.parse('2026-12-05T10:00:00Z');
    expect(expiracao('2026-12-11T12:00:00Z', agora)).toBe('expira em 6 dias');
    expect(expiracao('2026-12-06T12:00:00Z', agora)).toBe('expira amanhã');
    expect(expiracao('2026-12-05T20:00:00Z', agora)).toBe('expira hoje');
  });
});

describe('Dados do escritório', () => {
  let http: HttpTestingController;
  const avisos = { open: vi.fn() };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: avisos },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => vi.useRealTimers());

  it('exporta os conjuntos escolhidos e bloqueia enquanto gera, atualizando a cada 5 s', async () => {
    vi.useFakeTimers();
    const tela = TestBed.createComponent(Dados);
    http.expectOne(lista).flush(pagina([]));
    await vi.advanceTimersByTimeAsync(0);
    tela.detectChanges();

    tela.componentInstance.alternar('FINANCEIRO', true);
    tela.componentInstance.formato.set('JSON');
    void tela.componentInstance.exportar();
    const envio = http.expectOne((r) => r.url.endsWith('/api/portabilidade/exportacoes'));
    expect(envio.request.body).toEqual({
      conjuntos: ['CLIENTES', 'PROCESSOS', 'FINANCEIRO'],
      formato: 'JSON',
    });
    const gerando = pedido({ status: 'EM_ANDAMENTO', formato: 'JSON' });
    envio.flush(gerando);
    await vi.advanceTimersByTimeAsync(0);
    http.expectOne(lista).flush(pagina([gerando]));
    await vi.advanceTimersByTimeAsync(0);
    tela.detectChanges();

    const texto = tela.nativeElement.textContent as string;
    expect(texto).toContain('Gerando…');
    expect(texto).toContain('Aguarde o pedido atual terminar.');
    const exportar = [...tela.nativeElement.querySelectorAll('button')].find(
      (b) => (b as HTMLElement).textContent?.trim() === 'Exportar',
    ) as HTMLButtonElement;
    expect(exportar.disabled).toBe(true);

    await vi.advanceTimersByTimeAsync(5000);
    http
      .expectOne(lista)
      .flush(pagina([{ ...gerando, status: 'CONCLUIDA', tamanho: 2048, expiraEm: null }]));
    await vi.advanceTimersByTimeAsync(0);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Pronto');
    expect(tela.nativeElement.textContent).toContain('2 KB');
    await vi.advanceTimersByTimeAsync(5000);
    http.expectNone(lista);
  });

  it('409: avisa que já há um pedido em andamento', async () => {
    const tela = TestBed.createComponent(Dados);
    http.expectOne(lista).flush(pagina([pedido({ status: 'EXPIRADA', tipo: 'BACKUP' })]));
    await new Promise((r) => setTimeout(r));
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Pedir de novo');

    void tela.componentInstance.repetir(tela.componentInstance.pedidos()[0]);
    http
      .expectOne((r) => r.url.endsWith('/api/portabilidade/backups'))
      .flush(
        { status: 409, type: '/problemas/portabilidade-em-andamento' },
        { status: 409, statusText: 'Conflict' },
      );
    await new Promise((r) => setTimeout(r));
    expect(avisos.open).toHaveBeenCalledWith('Aguarde o pedido atual terminar.', undefined, {
      duration: 8000,
    });
    http.expectOne(lista).flush(pagina([]));
  });
});
