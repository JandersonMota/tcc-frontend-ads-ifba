import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ClienteResponse } from '../../api/models/cliente-response';
import { PagedModelClienteResponse } from '../../api/models/paged-model-cliente-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { ListaDeClientes } from './lista-de-clientes';

const ANA: ClienteResponse = {
  id: 'c1',
  nome: 'Ana Souza',
  tipo: 'PF',
  documento: '52998224725',
  telefones: ['71999998888'],
  ativo: true,
  cadastradoEm: '2026-12-01T10:00:00Z',
  email: null,
  endereco: null,
  estadoCivil: null,
  nacionalidade: null,
  profissao: null,
};

function pagina(clientes: ClienteResponse[], total = clientes.length): PagedModelClienteResponse {
  return { content: clientes, page: { number: 0, size: 20, totalElements: total, totalPages: 1 } };
}

const TODAS = ['CLIENTE_VISUALIZAR', 'CLIENTE_CRIAR', 'CLIENTE_EDITAR', 'CLIENTE_EXCLUIR'];

// O primeiro teste compila o Material (tabela, menu, paginador): passa dos 5 s padrão.
describe('ListaDeClientes', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir(
    opcoes: {
      lista?: PagedModelClienteResponse | null;
      status?: number;
      totalGeral?: number;
      limite?: number;
      permissoes?: string[];
      busca?: string;
      dialogo?: string;
    } = {},
  ) {
    const lista = opcoes.lista === undefined ? pagina([ANA]) : opcoes.lista;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        ...(opcoes.dialogo
          ? [
              {
                provide: MatDialog,
                useValue: { open: () => ({ afterClosed: () => of(opcoes.dialogo) }) },
              },
            ]
          : []),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ permissoes: opcoes.permissoes ?? TODAS } as never);
    const fixture = TestBed.createComponent(ListaDeClientes);
    if (opcoes.busca) fixture.componentRef.setInput('busca', opcoes.busca);
    fixture.detectChanges();

    http.expectOne('/api/escritorio').flush({ limites: { clientes: opcoes.limite ?? 50 } });
    http
      .expectOne((r) => r.url === '/api/clientes' && r.params.get('size') === '1')
      .flush(pagina([], opcoes.totalGeral ?? lista?.page.totalElements ?? 0));
    const pedido = http.expectOne(
      (r) => r.url === '/api/clientes' && r.params.get('size') === '20',
    );
    pedido.flush(lista, { status: opcoes.status ?? 200, statusText: 'x' });
    await new Promise((r) => setTimeout(r)); // as respostas passam por várias promessas até os signals
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, pedido: pedido.request, texto: () => el.textContent ?? '' };
  }

  afterEach(() => http.verify());

  it('mostra nome, documento e telefone formatados, sem a coluna Situação nos ativos', async () => {
    const { el, texto } = await abrir();
    expect(texto()).toContain('1 cliente');
    expect(texto()).toContain('Ana Souza');
    expect(texto()).toContain('529.982.247-25');
    expect(el.querySelector('a[href^="tel:"]')?.getAttribute('href')).toBe('tel:+5571999998888');
    expect(texto()).not.toContain('Situação');
    expect(el.querySelector('[aria-label="Ações para Ana Souza"]')).not.toBeNull();
    expect(el.querySelector('mat-icon[aria-label="Pessoa física"]')).not.toBeNull();
  });

  it('só com CLIENTE_VISUALIZAR, não oferece cadastrar nem as ações da linha', async () => {
    const { el, texto } = await abrir({ permissoes: ['CLIENTE_VISUALIZAR'] });
    expect(texto()).not.toContain('Novo cliente');
    expect(el.querySelector('[aria-label="Ações para Ana Souza"]')).toBeNull();
  });

  it('sem nenhum cliente no escritório, convida a cadastrar o primeiro', async () => {
    const { texto } = await abrir({ lista: pagina([]) });
    expect(texto()).toContain('Nenhum cliente cadastrado ainda.');
    expect(texto()).toContain('Cadastrar o primeiro cliente');
  });

  it('busca sem resultado diz o termo e oferece limpar e cadastrar', async () => {
    const { texto, pedido } = await abrir({ lista: pagina([]), totalGeral: 30, busca: 'joão' });
    expect(pedido.params.get('busca')).toBe('joão');
    expect(texto()).toContain('Nenhum cliente encontrado para “joão”.');
    expect(texto()).toContain('Limpar filtros');
    expect(texto()).toContain('Cadastrar cliente “joão”');
  });

  it('a partir de 80% do plano, mostra o uso', async () => {
    const { texto } = await abrir({ totalGeral: 42 });
    expect(texto()).toContain('Você usou 42 de 50 clientes do plano.');
  });

  it('no limite do plano, Novo cliente explica o limite em vez de abrir o formulário', async () => {
    const { fixture, el } = await abrir({ totalGeral: 50 });
    const abrirDialogo = vi.spyOn(fixture.componentInstance.dialog, 'open');
    const novo = el.querySelector<HTMLElement>('[data-atalho="n"]')!;
    expect(novo.tagName).toBe('BUTTON');
    novo.click();
    expect(abrirDialogo).toHaveBeenCalledWith(expect.anything(), {
      data: { recurso: 'clientes', limite: 50 },
      maxWidth: 480,
    });
  });

  it('sem CLIENTE_VISUALIZAR (403), explica em vez de mostrar erro', async () => {
    const { texto } = await abrir({ lista: null, status: 403 });
    expect(texto()).toContain('Você não tem acesso aos clientes');
  });

  it('desativar chama a API, recarrega e oferece desfazer', async () => {
    const { fixture } = await abrir();
    const feito = fixture.componentInstance.desativar(ANA);
    http.expectOne({ method: 'POST', url: '/api/clientes/c1/desativar' }).flush(null);
    await feito;
    http
      .expectOne((r) => r.url === '/api/clientes' && r.params.get('size') === '20')
      .flush(pagina([]));
    expect(document.body.textContent).toContain('Cliente desativado.');
    expect(document.body.textContent).toContain('Desfazer');
  });

  it('exclusão recusada (cliente em processo) explica e oferece desativar', async () => {
    const { fixture } = await abrir({ dialogo: 'confirmar' });
    const feito = fixture.componentInstance.excluir(ANA);
    await Promise.resolve();
    // O DELETE pede texto: o Problem Details chega como string, como no navegador.
    http.expectOne({ method: 'DELETE', url: '/api/clientes/c1' }).flush(
      JSON.stringify({
        type: '/problemas/cliente-vinculado-a-processo',
        detail: 'O cliente está vinculado a processo e não pode ser excluído.',
      }),
      { status: 422, statusText: 'x' },
    );
    await feito;
    expect(document.body.textContent).toContain('vinculado a processo');
    expect(document.body.textContent).toContain('Desativar');
  });
});
