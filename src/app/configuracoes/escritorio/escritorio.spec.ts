import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Escritorio, medidor, tamanho } from './escritorio';

const esperar = () => new Promise((r) => setTimeout(r));
const escritorio = {
  id: 'e1',
  nome: 'Silva & Associados',
  ativo: true,
  cadastradoEm: '2026-01-01T00:00:00Z',
  plano: 'FREE',
  limites: { usuariosAtivos: 2, clientes: 50, processos: 50, armazenamentoBytes: 1024 ** 3 },
};
const pagina = (total: number, content: unknown[] = []) => ({
  content,
  page: { totalElements: total, number: 0, size: 1, totalPages: 1 },
});

describe('regras do escritório', () => {
  it('formata tamanhos e medidores', () => {
    expect(tamanho(1024 ** 3)).toBe('1 GB');
    expect(tamanho(85 * 1024 ** 2)).toBe('85 MB');
    expect(tamanho(1.5 * 1024)).toBe('1,5 KB');
    expect(medidor('Clientes', 42, 50).texto).toBe('42 de 50');
    expect(medidor('Clientes', null, 50).texto).toBe('até 50');
  });
});

describe('Escritorio', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  async function abrir(proprietario: boolean, permissoes: string[]) {
    TestBed.inject(Sessao).perfil.set({
      id: 'u1',
      nome: 'Helena',
      email: 'h@x.br',
      escritorioId: 'e1',
      proprietario,
      permissoes,
    });
    const tela = TestBed.createComponent(Escritorio);
    http.expectOne((r) => r.url.endsWith('/api/escritorio')).flush(escritorio);
    await esperar();
    return tela;
  }

  it('mostra o uso que a pessoa pode ver e marca o limite atingido', async () => {
    const tela = await abrir(true, ['USUARIO_VISUALIZAR', 'CLIENTE_VISUALIZAR']);
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios'))
      .flush(pagina(3, [{ ativo: true }, { ativo: true }, { ativo: false }]));
    http.expectOne((r) => r.url.endsWith('/api/clientes')).flush(pagina(42));
    http.expectNone((r) => r.url.endsWith('/api/processos'));
    await esperar();
    tela.detectChanges();

    const texto = tela.nativeElement.textContent as string;
    expect(texto).toMatch(/Usuários ativos\s?2 de 2\s?Limite atingido/);
    expect(texto).toMatch(/Clientes\s?42 de 50/);
    expect(texto).toMatch(/Processos\s?até 50/);
    expect(texto).toMatch(/Documentos\s?até 1 GB/);
    expect(tela.nativeElement.querySelectorAll('[role="meter"]').length).toBe(2);
    http.verify();
  });

  it('o proprietário salva o nome', async () => {
    const tela = await abrir(true, []);
    tela.detectChanges();
    const campo = tela.nativeElement.querySelector('input') as HTMLInputElement;
    campo.value = 'Silva Advogados';
    campo.dispatchEvent(new Event('input'));
    tela.componentInstance.salvar();

    const pedido = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/escritorio'));
    expect(pedido.request.body).toEqual({ nome: 'Silva Advogados' });
    pedido.flush({ ...escritorio, nome: 'Silva Advogados' });
    await esperar();
    expect(tela.componentInstance.escritorio()?.nome).toBe('Silva Advogados');
  });

  it('quem não é proprietário só lê o nome', async () => {
    const tela = await abrir(false, []);
    tela.detectChanges();
    expect(tela.nativeElement.querySelector('input')).toBeNull();
    expect(tela.nativeElement.textContent).toContain('Só o proprietário');
  });
});
