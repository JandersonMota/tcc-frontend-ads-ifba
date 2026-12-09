import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { FichaDoCliente } from './ficha-do-cliente';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({
  content,
  page: { totalElements: content.length, number: 0, size: 50, totalPages: 1 },
});

const cliente = {
  id: 'c1',
  tipo: 'PF',
  nome: 'Ana Souza',
  documento: '52998224725',
  telefones: ['71999998888'],
  email: 'ana@exemplo.com',
  nacionalidade: 'brasileira',
  estadoCivil: 'CASADO',
  profissao: null,
  endereco: null,
  ativo: true,
  cadastradoEm: '2026-03-12T10:00:00Z',
};

describe('FichaDoCliente', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let resposta: string | undefined;

  async function abrir(dados: object = cliente) {
    resposta = undefined;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: MatDialog,
          useValue: { open: () => ({ afterClosed: () => of(resposta) }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      permissoes: ['CLIENTE_VISUALIZAR', 'CLIENTE_EDITAR', 'CLIENTE_EXCLUIR'],
    } as never);
    const fixture = TestBed.createComponent(FichaDoCliente);
    fixture.componentRef.setInput('id', 'c1');
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/clientes/c1' }).flush(dados);
    await esperar();
    http
      .expectOne((r) => r.url === '/api/clientes/c1/processos')
      .flush(pagina([{ id: 'p1', numeroCnj: '0000001-02.2026.8.05.0001', status: 'ATIVO' }]));
    http.expectOne((r) => r.url === '/api/clientes/c1/documentos').flush(pagina([]));
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('cabeçalho com documento, telefone e situação; abas com contagem', async () => {
    const { texto } = await abrir();
    expect(texto()).toContain('Ana Souza');
    expect(texto()).toContain('CPF 529.982.247-25');
    expect(texto()).toContain('(71) 99999-8888');
    expect(texto()).toContain('cliente desde 12/03/2026');
    expect(texto()).toContain('Processos 1');
    expect(texto()).toContain('Documentos 0');
    expect(texto()).toContain('Casado(a)');
  });

  it('cliente desativado mostra a faixa com Reativar', async () => {
    const { texto } = await abrir({ ...cliente, ativo: false });
    expect(texto()).toContain('Cliente desativado.');
    expect(texto()).toContain('Reativar');
  });

  it('cliente inexistente (404) oferece voltar para a lista', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FichaDoCliente);
    fixture.componentRef.setInput('id', 'xx');
    fixture.detectChanges();
    http.expectOne('/api/clientes/xx').flush({}, { status: 404, statusText: 'x' });
    await esperar();
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent;
    expect(texto).toContain('Este cliente não existe ou foi excluído.');
    expect(texto).toContain('Voltar para a lista');
  });

  it('anexa o arquivo escolhido e recarrega os documentos', async () => {
    const { tela } = await abrir();
    const arquivo = new File(['x'], 'rg.pdf', { type: 'application/pdf' });
    const entrada = { files: [arquivo], value: 'C:\\rg.pdf' } as unknown as HTMLInputElement;
    const feito = tela.anexar(entrada);
    const pedido = http.expectOne({ method: 'POST', url: '/api/clientes/c1/documentos' });
    expect((pedido.request.body as FormData).get('arquivo')).toBeInstanceOf(File);
    pedido.flush({ id: 'd1' });
    await esperar();
    http.expectOne((r) => r.url === '/api/clientes/c1/documentos').flush(pagina([]));
    await feito;
    expect(entrada.value).toBe('');
  });

  it('excluir confirmado apaga e volta à lista', async () => {
    const { tela } = await abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    resposta = 'confirmar';
    const feito = tela.excluir();
    await esperar();
    http.expectOne({ method: 'DELETE', url: '/api/clientes/c1' }).flush('');
    await feito;
    expect(navegar).toHaveBeenCalledWith(['/clientes']);
  });
});
