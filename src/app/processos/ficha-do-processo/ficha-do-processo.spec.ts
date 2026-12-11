import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Compromisso, FichaDoProcesso, ordenarCompromissos } from './ficha-do-processo';
import { Movimentacoes } from './movimentacoes';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({
  content,
  page: { totalElements: content.length, number: 0, size: 50, totalPages: 1 },
});
const amanha = new Date(Date.now() + 86_400_000).toLocaleDateString('sv-SE');

const processo = {
  id: 'p1',
  numeroCnj: '0001234-91.2026.8.05.0001',
  classe: 'Procedimento comum cível',
  assunto: null,
  tribunal: 'TJBA',
  vara: '1ª Vara Cível',
  comarca: 'Salvador',
  status: 'ATIVO',
  clientes: [{ id: 'c1', nome: 'Ana Souza' }],
  dataDistribuicao: null,
  valorCausa: 50000,
  cadastradoEm: '2026-08-15T10:00:00Z',
};
const prazo = {
  id: 'z1',
  descricao: 'Contestação',
  dataFim: amanha,
  dataInicio: null,
  prioridade: 'ALTA',
  processoId: 'p1',
  responsavelId: 'u2',
  status: 'PENDENTE',
  vencido: false,
};

describe('FichaDoProcesso', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let resposta: string | undefined;

  async function abrir(dados: object = processo) {
    resposta = undefined;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(resposta) }) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u1',
      nome: 'Helena',
      permissoes: ['PROCESSO_VISUALIZAR', 'PROCESSO_EDITAR', 'PROCESSO_EXCLUIR'],
    } as never);
    const fixture = TestBed.createComponent(FichaDoProcesso);
    fixture.componentRef.setInput('id', 'p1');
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/processos/p1' }).flush(dados);
    await esperar();
    fixture.detectChanges(); // desenha as abas: movimentações e documentos pedem as listas
    http.expectOne('/api/processos/p1/envolvidos').flush({
      clientes: [{ id: 'c1', nome: 'Ana Souza', documento: '52998224725', ativo: true }],
      advogados: [{ id: 'u2', nome: 'Rafael Lima', ativo: true }],
      partes: [{ id: 'x', nome: 'Banco X', polo: 'PASSIVO', tipoPessoa: 'PJ', documento: null }],
    });
    http.expectOne((r) => r.url === '/api/processos/p1/prazos').flush([prazo]);
    http.expectOne((r) => r.url === '/api/processos/p1/audiencias').flush([]);
    http.expectOne((r) => r.url === '/api/processos/p1/movimentacoes').flush(pagina([]));
    http.expectOne((r) => r.url === '/api/processos/p1/documentos').flush(pagina([]));
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { fixture, tela: fixture.componentInstance, texto };
  }

  afterEach(() => http?.verify());

  it('ordena prazos e audiências: vencidos primeiro, depois por data', () => {
    const p = (id: string, data: string, vencido = false) =>
      ({ tipo: 'prazo', data, prazo: { id, vencido } }) as unknown as Compromisso;
    const ordem = ordenarCompromissos([
      p('b', '2026-12-20'),
      p('a', '2026-12-10'),
      p('v', '2026-12-01', true),
    ]).map((c) => (c.tipo === 'prazo' ? c.prazo.id : ''));
    expect(ordem).toEqual(['v', 'a', 'b']);
  });

  it('cabeçalho com dados, clientes, advogados e próximo prazo', async () => {
    const { texto } = await abrir();
    expect(texto()).toContain('0001234-91.2026.8.05.0001');
    expect(texto()).toContain('TJBA');
    expect(texto()).toContain('Ativo');
    expect(texto()).toContain('Ana Souza');
    expect(texto()).toContain('Rafael Lima');
    expect(texto()).toContain('Próximo prazo: Contestação · vence amanhã');
  });

  it('cumprir o próximo prazo recarrega a agenda', async () => {
    const { tela } = await abrir();
    const feito = tela.cumprir(prazo as never);
    http.expectOne({ method: 'POST', url: '/api/processos/p1/prazos/z1/cumprir' }).flush({});
    await esperar();
    http.expectOne((r) => r.url === '/api/processos/p1/prazos').flush([]);
    http.expectOne((r) => r.url === '/api/processos/p1/audiencias').flush([]);
    await feito;
    expect(tela.proximoPrazo()).toBeUndefined();
  });

  it('processo suspenso não aceita movimentação e oferece reativar', async () => {
    const { fixture, texto } = await abrir({ ...processo, status: 'SUSPENSO' });
    fixture.componentRef.setInput('aba', 'movimentacoes');
    expect(texto()).toContain('Suspenso');
    expect(texto()).toContain('Movimentações só podem ser registradas em processos ativos.');
  });

  it('registra movimentação com a data e a descrição', async () => {
    const { fixture } = await abrir();
    fixture.componentRef.setInput('aba', 'movimentacoes');
    fixture.detectChanges();
    const movimentacoes = fixture.debugElement.query(
      (d) => d.componentInstance instanceof Movimentacoes,
    ).componentInstance as Movimentacoes;
    movimentacoes.abrirFormulario();
    movimentacoes.form.patchValue({ data: '2026-08-20', descricao: ' Sentença publicada ' });
    const feito = movimentacoes.registrar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/processos/p1/movimentacoes' });
    expect(pedido.request.body).toEqual({ data: '2026-08-20', descricao: 'Sentença publicada' });
    pedido.flush({});
    await esperar();
    http.expectOne((r) => r.url === '/api/processos/p1/movimentacoes').flush(pagina([]));
    await feito;
    expect(movimentacoes.registrando()).toBe(false);
  });

  it('excluir confirmado apaga e volta à lista', async () => {
    const { tela } = await abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    resposta = 'confirmar';
    const feito = tela.excluir();
    await esperar();
    http.expectOne({ method: 'DELETE', url: '/api/processos/p1' }).flush('');
    await feito;
    expect(navegar).toHaveBeenCalledWith(['/processos']);
  });

  it('processo inexistente (404) oferece voltar para a lista', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FichaDoProcesso);
    fixture.componentRef.setInput('id', 'xx');
    fixture.detectChanges();
    http.expectOne('/api/processos/xx').flush({}, { status: 404, statusText: 'x' });
    await esperar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Este processo não existe ou foi excluído.',
    );
  });
});
