import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { FinanceiroDoVinculo, resumoFinanceiro } from './financeiro-do-vinculo';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({ content, page: { totalElements: content.length } });
const conta = (extra: Record<string, unknown>) => ({
  id: 'k1',
  descricao: 'Conta',
  vencimento: '2026-12-01',
  valor: 1000,
  valorPago: 0,
  saldo: 1000,
  status: 'ABERTA',
  ...extra,
});

describe('resumoFinanceiro', () => {
  it('em aberto e atrasado pelos saldos; recebido sem as canceladas', () => {
    const contas = [
      { saldo: 0, valorPago: 1000, status: 'PAGA' },
      { saldo: 500, valorPago: 500, status: 'ATRASADA' },
      { saldo: 800, valorPago: 0, status: 'ABERTA' },
      { saldo: 300, valorPago: 200, status: 'CANCELADA' },
    ] as ContaReceberResponse[];
    expect(resumoFinanceiro(contas)).toEqual({ emAberto: 1300, atrasado: 500, recebido: 1500 });
  });
});

describe('FinanceiroDoVinculo', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  afterEach(() => http.verify());

  function abrir(vinculo: 'cliente' | 'processo') {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ id: 'u1', permissoes: ['FINANCEIRO_VISUALIZAR'] } as never);
    const fixture = TestBed.createComponent(FinanceiroDoVinculo);
    fixture.componentRef.setInput('vinculo', vinculo);
    fixture.componentRef.setInput('id', 'x1');
    fixture.detectChanges();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  it('cliente: contas pelo clienteId, com resumo e listas', async () => {
    const { texto } = abrir('cliente');
    const honorarios = http.expectOne((r) => r.url === '/api/financeiro/honorarios');
    expect(honorarios.request.params.get('clienteId')).toBe('x1');
    honorarios.flush(pagina([{ id: 'h1', descricao: 'Iniciais', tipo: 'FIXO', valor: 3000 }]));
    http.expectOne((r) => r.url === '/api/financeiro/contratos').flush(pagina([]));
    await esperar();
    const contas = http.expectOne((r) => r.url === '/api/financeiro/contas-receber');
    expect(contas.request.params.get('clienteId')).toBe('x1');
    contas.flush(pagina([conta({ status: 'ATRASADA', saldo: 400, valorPago: 600 })]));
    await esperar();
    expect(texto()).toMatch(/Atrasado\s?R\$\s400,00/);
    expect(texto()).toMatch(/Recebido\s?R\$\s600,00/);
    expect(texto()).toContain('Honorários (1)');
    expect(texto()).toContain('Nenhum contrato.');
  });

  it('processo: junta as contas de cada honorário, em ordem de vencimento', async () => {
    const { tela } = abrir('processo');
    const honorarios = http.expectOne((r) => r.url === '/api/financeiro/honorarios');
    expect(honorarios.request.params.get('processoId')).toBe('x1');
    honorarios.flush(pagina([{ id: 'h1' }, { id: 'h2' }]));
    http.expectOne((r) => r.url === '/api/financeiro/contratos').flush(pagina([]));
    await esperar();
    const pedidos = http.match((r) => r.url === '/api/financeiro/contas-receber');
    expect(pedidos.map((r) => r.request.params.get('honorarioId'))).toEqual(['h1', 'h2']);
    pedidos[0].flush(pagina([conta({ id: 'a', vencimento: '2027-02-01' })]));
    pedidos[1].flush(pagina([conta({ id: 'b', vencimento: '2027-01-01' })]));
    await esperar();
    expect(tela.contas().map((c) => c.id)).toEqual(['b', 'a']);
  });
});
