import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PagedModelProcessoResponse } from '../../api/models/paged-model-processo-response';
import { ProcessoResponse } from '../../api/models/processo-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { ListaDeProcessos } from './lista-de-processos';

const PROCESSO: ProcessoResponse = {
  id: 'p1',
  numeroCnj: '0001234-55.2025.8.05.0001',
  tribunal: 'TJBA',
  status: 'ATIVO',
  classe: 'Procedimento comum',
  assunto: 'Indenização',
  comarca: null,
  vara: null,
  dataDistribuicao: '2025-03-01',
  valorCausa: null,
  cadastradoEm: '2026-12-01T10:00:00Z',
  clientes: [
    { id: 'c1', nome: 'Ana Souza' },
    { id: 'c2', nome: 'Bruno Lima' },
    { id: 'c3', nome: 'Carla Dias' },
  ],
};

function pagina(
  processos: ProcessoResponse[],
  total = processos.length,
): PagedModelProcessoResponse {
  return { content: processos, page: { number: 0, size: 20, totalElements: total, totalPages: 1 } };
}

// O primeiro teste compila o Material (tabela, ordenação, paginador): passa dos 5 s padrão.
describe('ListaDeProcessos', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir(
    opcoes: {
      lista?: PagedModelProcessoResponse | null;
      status?: number;
      entradas?: Record<string, string>;
    } = {},
  ) {
    const lista = opcoes.lista === undefined ? pagina([PROCESSO]) : opcoes.lista;
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ permissoes: ['PROCESSO_VISUALIZAR'] } as never);
    const fixture = TestBed.createComponent(ListaDeProcessos);
    for (const [nome, valor] of Object.entries(opcoes.entradas ?? {}))
      fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();

    http.expectOne('/api/escritorio').flush({ limites: { processos: 50 } });
    http
      .expectOne((r) => r.url === '/api/processos' && r.params.get('size') === '1')
      .flush(pagina([], lista?.page.totalElements ?? 0));
    const pedido = http.expectOne(
      (r) => r.url === '/api/processos' && r.params.get('size') === '20',
    );
    pedido.flush(lista, { status: opcoes.status ?? 200, statusText: 'x' });
    await new Promise((r) => setTimeout(r)); // as respostas passam por várias promessas até os signals
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { el, pedido: pedido.request, texto: () => el.textContent ?? '' };
  }

  afterEach(() => http.verify());

  it('mostra até dois clientes com link e conta os demais', async () => {
    const { el, texto, pedido } = await abrir();
    expect(pedido.params.get('status')).toBe('ATIVO');
    expect(texto()).toContain('0001234-55.2025.8.05.0001');
    expect(el.querySelector('a[href="/clientes/c1"]')?.textContent).toBe('Ana Souza');
    expect(el.querySelector('a[href="/clientes/c2"]')?.textContent).toBe('Bruno Lima');
    expect(el.querySelector('a[href="/clientes/c3"]')).toBeNull();
    expect(el.querySelector('.mais')?.getAttribute('title')).toBe('Carla Dias');
    expect(texto()).toContain('+1');
    expect(texto()).toContain('Procedimento comum · Indenização');
    expect(texto()).toContain('01/03/2025');
    expect(texto()).toContain('Ativo');
    expect(texto()).not.toContain('Novo processo');
  });

  it('leva busca, status e ordenação da URL para a API', async () => {
    const { pedido } = await abrir({
      lista: pagina([]),
      entradas: { busca: 'ana', status: 'TODOS', sort: 'dataDistribuicao,desc' },
    });
    expect(pedido.params.get('busca')).toBe('ana');
    expect(pedido.params.has('status')).toBe(false);
    expect(pedido.params.get('sort')).toBe('dataDistribuicao,desc');
  });

  it('busca sem resultado diz o termo e oferece limpar', async () => {
    const { texto } = await abrir({ lista: pagina([]), entradas: { busca: 'joão' } });
    expect(texto()).toContain('Nenhum processo encontrado para “joão”.');
    expect(texto()).toContain('Limpar filtros');
  });

  it('sem PROCESSO_VISUALIZAR (403), explica em vez de mostrar erro', async () => {
    const { texto } = await abrir({ lista: null, status: 403 });
    expect(texto()).toContain('Você não tem acesso aos processos');
  });
});
