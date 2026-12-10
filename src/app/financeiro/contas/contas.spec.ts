import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Contas, fimDoMes, lerFiltro, totais } from './contas';
import { RegistrarPagamento, depoisDoPagamento } from './registrar-pagamento';

const esperar = () => new Promise((r) => setTimeout(r));
const hoje = new Date().toLocaleDateString('sv-SE');
const conta = (id: string, extra: Partial<ContaReceberResponse> = {}) =>
  ({
    id,
    descricao: `Conta ${id}`,
    clienteId: 'c1',
    vencimento: hoje,
    valor: 1000,
    valorPago: 0,
    saldo: 1000,
    status: 'ABERTA',
    parcelamentoId: null,
    ...extra,
  }) as ContaReceberResponse;
const pagina = (content: unknown[]) => ({
  content,
  page: { totalElements: content.length, number: 0, size: 200, totalPages: 1 },
});

describe('regras das contas', () => {
  it('lê o filtro, inclusive o ?status=ATRASADA do painel', () => {
    expect(lerFiltro('ATRASADA')).toBe('atrasadas');
    expect(lerFiltro('pagas')).toBe('pagas');
    expect(lerFiltro(undefined)).toBe('abertas');
    expect(lerFiltro('xyz')).toBe('abertas');
  });

  it('acha o último dia do mês, inclusive em fevereiro bissexto', () => {
    expect(fimDoMes('2026-12-09')).toBe('2026-12-31');
    expect(fimDoMes('2028-02-10')).toBe('2028-02-29');
  });

  it('soma o saldo em aberto e o atrasado, sem pagas nem canceladas', () => {
    expect(
      totais([
        conta('a', { saldo: 100.1 }),
        conta('b', { status: 'ATRASADA', saldo: 200.2 }),
        conta('c', { status: 'PAGA', saldo: 0 }),
        conta('d', { status: 'CANCELADA', saldo: 999 }),
      ]),
    ).toEqual({ emAberto: 300.3, atrasado: 200.2 });
  });

  it('diz se quitou ou quanto resta', () => {
    expect(depoisDoPagamento('receber', 2000, 2000)).toBe(
      'Recebimento registrado. A conta está paga.',
    );
    expect(depoisDoPagamento('pagar', 2000, 1500)).toMatch(
      /^Pagamento registrado\. Restam R\$\s500,00\.$/,
    );
  });
});

describe('Contas', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let dialogo: { open: ReturnType<typeof vi.fn> };

  async function abrir(
    tipo: 'receber' | 'pagar',
    lista: ContaReceberResponse[],
    entradas: Record<string, string> = {},
    permissoes = ['FINANCEIRO_VISUALIZAR', 'FINANCEIRO_PAGAMENTO_REGISTRAR', 'FINANCEIRO_EXCLUIR'],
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
    const fixture = TestBed.createComponent(Contas);
    fixture.componentRef.setInput('tipo', tipo);
    for (const [nome, valor] of Object.entries(entradas))
      fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();
    const url =
      tipo === 'receber' ? '/api/financeiro/contas-receber' : '/api/financeiro/contas-pagar';
    const pedido = http.expectOne((r) => r.url === url);
    pedido.flush(pagina(lista));
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    };
    return { tela: fixture.componentInstance, texto, pedido, url };
  }

  afterEach(() => http.verify());

  it('a receber: abertas e atrasadas até o fim do mês, com os totais e a ação na linha', async () => {
    const { texto, pedido } = await abrir('receber', [
      conta('a', { valor: 3000, valorPago: 1000, saldo: 2000 }),
      conta('b', { status: 'ATRASADA', saldo: 500, valor: 500 }),
    ]);
    expect(pedido.request.params.getAll('status')).toEqual(['ABERTA', 'ATRASADA']);
    expect(pedido.request.params.get('vencimentoAte')).toBe(fimDoMes(hoje));
    expect(texto()).toMatch(/Em aberto R\$\s2\.500,00/);
    expect(texto()).toMatch(/Atrasado R\$\s500,00/);
    expect(texto()).toContain('2 contas');
    expect(texto()).toContain('Registrar recebimento');
    expect(texto()).toContain('Atrasada');
  });

  it('o link do painel (?status=ATRASADA) filtra só as atrasadas', async () => {
    const { pedido } = await abrir('receber', [], { status: 'ATRASADA' });
    expect(pedido.request.params.getAll('status')).toEqual(['ATRASADA']);
  });

  it('a pagar: coluna Fornecedor e busca na API', async () => {
    const { texto, pedido } = await abrir(
      'pagar',
      [{ ...conta('p'), fornecedor: 'Papelaria Central' } as never],
      { busca: 'papel', periodo: 'todos' },
    );
    expect(pedido.request.params.get('busca')).toBe('papel');
    expect(pedido.request.params.has('vencimentoAte')).toBe(false);
    expect(texto()).toContain('Fornecedor');
    expect(texto()).toContain('Papelaria Central');
    expect(texto()).toContain('Registrar pagamento');
  });

  it('excluir uma parcela exclui o parcelamento inteiro', async () => {
    const { tela, url } = await abrir('receber', [conta('a', { parcelamentoId: 'pc1' })]);
    const feito = tela.excluir(tela.contas()![0]);
    await esperar();
    expect(dialogo.open.mock.calls[0][1].data.rotuloConfirmar).toBe('Excluir parcelamento');
    http.expectOne({ method: 'DELETE', url: `${url}/parcelamentos/pc1` }).flush('');
    await esperar();
    http.expectOne((r) => r.url === url).flush(pagina([]));
    await feito;
  });

  it('sem permissão de registrar, a ação não aparece', async () => {
    const { texto } = await abrir('receber', [conta('a')], {}, ['FINANCEIRO_VISUALIZAR']);
    expect(texto()).not.toContain('Registrar recebimento');
  });
});

describe('RegistrarPagamento', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let fechar: ReturnType<typeof vi.fn>;

  function abrir() {
    fechar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close: fechar } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            tipo: 'receber',
            conta: { id: 'k1', descricao: 'Honorários (2/3)', saldo: 2000 },
            quem: 'João Souza',
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RegistrarPagamento);
    fixture.detectChanges();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('vem com o saldo, hoje e Pix: um clique registra tudo', async () => {
    const { tela } = abrir();
    expect(tela.form.getRawValue()).toEqual({ valor: '2.000,00', data: hoje, forma: 'PIX' });
    const feito = tela.enviar();
    const pedido = http.expectOne({
      method: 'POST',
      url: '/api/financeiro/contas-receber/k1/pagamentos',
    });
    expect(pedido.request.body).toEqual({ valor: 2000, data: hoje, forma: 'PIX' });
    pedido.flush({ id: 'pg1' });
    await feito;
    expect(fechar).toHaveBeenCalledWith('Recebimento registrado. A conta está paga.');
  });

  it('bloqueia valor acima do saldo e data futura', async () => {
    const { tela, texto } = abrir();
    tela.form.patchValue({ valor: '2.000,01', data: '2999-01-01' });
    await tela.enviar();
    expect(texto()).toMatch(/O valor passa do saldo da conta \(R\$\s2\.000,00\)\./);
    expect(texto()).toContain('A data não pode ser futura.');
  });
});
