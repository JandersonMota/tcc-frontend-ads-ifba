import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { DetalheDaConta } from './detalhe-da-conta';

const esperar = () => new Promise((r) => setTimeout(r));
const contaReceber = (extra: Record<string, unknown> = {}) => ({
  id: 'k2',
  descricao: 'Honorários (2/3)',
  clienteId: 'c1',
  honorarioId: 'h1',
  parcelamentoId: 'pc1',
  categoriaId: null,
  centroCustoId: null,
  vencimento: '2026-12-03',
  valor: 2000,
  valorPago: 1500,
  saldo: 500,
  status: 'ATRASADA',
  criadoEm: '2026-11-01T10:00:00Z',
  ...extra,
});

describe('DetalheDaConta', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let dialogo: { open: ReturnType<typeof vi.fn> };

  async function abrir(
    permissoes = ['FINANCEIRO_VISUALIZAR', 'FINANCEIRO_PAGAMENTO_REGISTRAR', 'CLIENTE_VISUALIZAR'],
  ) {
    dialogo = { open: vi.fn(() => ({ afterClosed: () => of('confirmar') })) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialog, useValue: dialogo },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ id: 'u1', permissoes } as never);
    const fixture = TestBed.createComponent(DetalheDaConta);
    fixture.componentRef.setInput('tipo', 'receber');
    fixture.componentRef.setInput('id', 'k2');
    fixture.detectChanges();
    http.expectOne('/api/financeiro/contas-receber/k2').flush(contaReceber());
    await esperar();
    responderVinculos();
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  function responderVinculos() {
    http
      .expectOne('/api/financeiro/contas-receber/k2/pagamentos')
      .flush([{ id: 'pg1', data: '2026-12-01', forma: 'PIX', valor: 1500 }]);
    http.expectOne('/api/clientes/c1').flush({ id: 'c1', nome: 'João Souza' });
    http
      .expectOne('/api/financeiro/honorarios/h1')
      .flush({ id: 'h1', descricao: 'Honorários iniciais', valor: 6000 });
    http.expectOne('/api/financeiro/contas-receber/parcelamentos/pc1').flush({
      id: 'pc1',
      parcelas: [
        { id: 'k3', parcela: 3, vencimento: '2027-01-03', valor: 2000, status: 'ABERTA' },
        { id: 'k1', parcela: 1, vencimento: '2026-11-03', valor: 2000, status: 'PAGA' },
        { id: 'k2', parcela: 2, vencimento: '2026-12-03', valor: 2000, status: 'ATRASADA' },
      ],
    });
  }

  afterEach(() => http.verify());

  it('mostra valores, cliente, honorário, parcelas em ordem e os recebimentos', async () => {
    const { texto, tela } = await abrir();
    expect(texto()).toContain('Honorários (2/3)');
    expect(texto()).toContain('Atrasada');
    expect(texto()).toContain('Cliente João Souza');
    expect(texto()).toMatch(/Saldo\s?R\$\s500,00/);
    expect(texto()).toMatch(/Honorários iniciais · R\$\s6\.000,00/);
    expect(tela.parcelas().map((p) => p.parcela)).toEqual([1, 2, 3]);
    expect(texto()).toContain('(esta)');
    expect(texto()).toContain('Pix');
    expect(texto()).toContain('Registrar recebimento');
    expect(texto()).toContain('Estornar');
  });

  it('estornar explica o efeito no caixa, chama a API e recarrega', async () => {
    const { tela } = await abrir();
    const feito = tela.estornar(tela.pagamentos()![0]);
    await esperar();
    const dados = dialogo.open.mock.calls[0][1].data;
    expect(dados.titulo).toMatch(/^Estornar o recebimento de R\$\s1\.500,00 de 01\/12\/2026\?$/);
    expect(dados.consequencia).toContain('A receita gerada no caixa também sai');
    http
      .expectOne({ method: 'DELETE', url: '/api/financeiro/contas-receber/k2/pagamentos/pg1' })
      .flush('');
    await esperar();
    http
      .expectOne('/api/financeiro/contas-receber/k2')
      .flush(contaReceber({ valorPago: 0, saldo: 2000 }));
    await esperar();
    responderVinculos();
    await feito;
    expect(tela.conta()?.saldo).toBe(2000);
  });

  it('sem permissão de registrar, não há Registrar nem Estornar', async () => {
    const { texto } = await abrir(['FINANCEIRO_VISUALIZAR', 'CLIENTE_VISUALIZAR']);
    expect(texto()).not.toContain('Registrar recebimento');
    expect(texto()).not.toContain('Estornar');
  });
});
