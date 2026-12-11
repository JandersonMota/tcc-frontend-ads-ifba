import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Sessao } from '../sessao/sessao';
import { BuscaGlobal, ehAtalho } from './busca-global';

const tecla = (key: string, alvo: HTMLElement) => {
  const evento = new KeyboardEvent('keydown', { key });
  Object.defineProperty(evento, 'target', { value: alvo });
  return evento;
};

describe('BuscaGlobal', () => {
  it('"/" é atalho fora de campos de texto', () => {
    expect(ehAtalho(tecla('/', document.body))).toBe(true);
    expect(ehAtalho(tecla('/', document.createElement('input')))).toBe(false);
    expect(ehAtalho(tecla('/', document.createElement('textarea')))).toBe(false);
    expect(ehAtalho(tecla('a', document.body))).toBe(false);
  });

  it('busca clientes e processos em paralelo e abre o cliente na aba Processos', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u0',
      nome: 'Helena',
      email: 'h@x.br',
      escritorioId: 'x',
      proprietario: false,
      permissoes: ['CLIENTE_VISUALIZAR', 'PROCESSO_VISUALIZAR'],
    });
    const tela = TestBed.createComponent(BuscaGlobal);
    tela.detectChanges();
    const busca = tela.componentInstance;

    void busca.buscar('jo');
    const clientes = http.expectOne((r) => r.url.endsWith('/api/clientes'));
    const processos = http.expectOne((r) => r.url.endsWith('/api/processos'));
    expect(clientes.request.params.get('busca')).toBe('jo');
    expect(clientes.request.params.get('situacao')).toBe('TODOS');
    expect(processos.request.params.get('busca')).toBe('jo');
    clientes.flush({ content: [{ id: 'c1', nome: 'João Lima', documento: '', ativo: true }] });
    processos.flush({ content: [] });
    await new Promise((r) => setTimeout(r));
    expect(busca.estado()).toBe('pronto');
    expect(busca.clientes().map((c) => c.nome)).toEqual(['João Lima']);

    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    busca.abrir({ option: { value: ['/clientes', 'c1'] } } as never);
    expect(navegar).toHaveBeenCalledWith(['/clientes', 'c1'], {
      queryParams: { aba: 'processos' },
    });

    void busca.buscar('j');
    http.expectNone((r) => r.url.endsWith('/api/clientes'));
    expect(busca.estado()).toBe('parado');
  });
});
