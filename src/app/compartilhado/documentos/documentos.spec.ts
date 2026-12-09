import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Documentos } from './documentos';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({
  content,
  page: { totalElements: content.length, number: 0, size: 50, totalPages: 1 },
});

describe('Documentos', () => {
  let http: HttpTestingController;

  async function abrir(vinculo: 'cliente' | 'processo') {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Documentos);
    fixture.componentRef.setInput('vinculo', vinculo);
    fixture.componentRef.setInput('id', 'x1');
    fixture.componentRef.setInput('podeEditar', true);
    const total = vi.fn();
    fixture.componentInstance.total.subscribe(total);
    fixture.detectChanges();
    return { tela: fixture.componentInstance, total };
  }

  afterEach(() => http.verify());

  it('lista os documentos do processo e informa o total', async () => {
    const { total } = await abrir('processo');
    http
      .expectOne((r) => r.url === '/api/processos/x1/documentos')
      .flush(pagina([{ id: 'd1', nomeArquivo: 'peticao.pdf', tamanho: 2048 }]));
    await esperar();
    expect(total).toHaveBeenCalledWith(1);
  });

  it('anexa o arquivo escolhido e recarrega a lista', async () => {
    const { tela } = await abrir('cliente');
    http.expectOne((r) => r.url === '/api/clientes/x1/documentos').flush(pagina([]));
    await esperar();
    const arquivo = new File(['x'], 'rg.pdf', { type: 'application/pdf' });
    const entrada = { files: [arquivo], value: 'C:\\rg.pdf' } as unknown as HTMLInputElement;
    const feito = tela.anexar(entrada);
    const pedido = http.expectOne({ method: 'POST', url: '/api/clientes/x1/documentos' });
    expect((pedido.request.body as FormData).get('arquivo')).toBeInstanceOf(File);
    pedido.flush({ id: 'd1' });
    await esperar();
    http.expectOne((r) => r.url === '/api/clientes/x1/documentos').flush(pagina([]));
    await feito;
    expect(entrada.value).toBe('');
  });
});
