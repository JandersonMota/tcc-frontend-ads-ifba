import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Sessao } from '../../nucleo/sessao/sessao';
import { NovaConta, disponivelNoHonorario, parcelasDe } from './nova-conta';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({ content, page: { totalElements: content.length } });
const honorario = { id: 'h1', descricao: 'Honorários iniciais', valor: 6000, clienteId: 'c1' };

describe('disponivelNoHonorario', () => {
  it('desconta as contas não canceladas, menos a que está sendo editada', () => {
    const contas = [
      { id: 'a', valor: 2000, status: 'PAGA' },
      { id: 'b', valor: 2000, status: 'ABERTA' },
      { id: 'c', valor: 1500, status: 'CANCELADA' },
    ];
    expect(disponivelNoHonorario(6000, contas)).toBe(2000);
    expect(disponivelNoHonorario(6000, contas, 'b')).toBe(4000);
  });
});

describe('parcelasDe', () => {
  it('centavos de sobra na 1ª parcela', () => {
    expect(
      parcelasDe(1000, 3, '2027-01-10', 'Honorários').map((p) => [
        p.descricao,
        p.vencimento,
        p.valor,
      ]),
    ).toEqual([
      ['Honorários (1/3)', '2027-01-10', 333.34],
      ['Honorários (2/3)', '2027-02-10', 333.33],
      ['Honorários (3/3)', '2027-03-10', 333.33],
    ]);
  });

  it('em mês mais curto, o último dia; depois volta ao dia do 1º', () => {
    expect(parcelasDe(300, 3, '2027-01-31', 'X').map((p) => p.vencimento)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
  });
});

describe('NovaConta', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir(tipo: 'receber' | 'pagar', entradas: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u1',
      permissoes: ['FINANCEIRO_CRIAR', 'FINANCEIRO_EDITAR'],
    } as never);
    const fixture = TestBed.createComponent(NovaConta);
    fixture.componentRef.setInput('tipo', tipo);
    for (const [nome, valor] of Object.entries(entradas))
      fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();
    const categorias = http.expectOne((r) => r.url === '/api/financeiro/categorias');
    expect(categorias.request.params.get('tipo')).toBe(tipo === 'receber' ? 'RECEITA' : 'DESPESA');
    categorias.flush([{ id: 'cat1', nome: 'Honorários', tipo: 'RECEITA' }]);
    http.expectOne('/api/financeiro/centros-custo').flush([]);
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  async function escolherClienteComHonorario(tela: NovaConta) {
    void tela.escolherCliente({ id: 'c1', nome: 'Ana Souza' });
    http.expectOne((r) => r.url === '/api/financeiro/honorarios').flush(pagina([honorario]));
    await esperar();
  }

  afterEach(() => http.verify());

  it('a pagar: só os obrigatórios e volta à lista', async () => {
    const { tela, texto } = await abrir('pagar');
    expect(texto()).toContain('Nova conta a pagar');
    await tela.enviar();
    expect(texto()).toContain('Informe o fornecedor.');

    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.patchValue({
      fornecedor: ' Papelaria Central ',
      descricao: 'Toner',
      valor: '1.250,50',
      vencimento: '2026-12-20',
    });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/financeiro/contas-pagar' });
    expect(pedido.request.body).toEqual({
      fornecedor: 'Papelaria Central',
      descricao: 'Toner',
      valor: 1250.5,
      vencimento: '2026-12-20',
    });
    pedido.flush({ id: 'k1' });
    await feito;
    expect(navegar).toHaveBeenCalledWith(['/financeiro/a-pagar', 'k1']);
  });

  it('a receber: pede o cliente antes de enviar', async () => {
    const { tela, texto } = await abrir('receber');
    tela.form.patchValue({ descricao: 'Consulta', valor: '300', vencimento: '2026-12-20' });
    await tela.enviar();
    expect(texto()).toContain('Escolha o cliente.');
  });

  it('com honorário, mostra quanto ainda cabe e bloqueia o que passar', async () => {
    const { tela, texto } = await abrir('receber');
    await escolherClienteComHonorario(tela);
    tela.form.controls.honorario.setValue('h1');
    const contas = http.expectOne((r) => r.url === '/api/financeiro/contas-receber');
    expect(contas.request.params.get('honorarioId')).toBe('h1');
    contas.flush(pagina([{ id: 'x', valor: 4000, status: 'PAGA' }]));
    await esperar();
    expect(texto()).toMatch(/Honorário de R\$\s6\.000,00: R\$\s2\.000,00 ainda não cobrados\./);

    tela.form.patchValue({
      descricao: 'Parcela final',
      valor: '2.500,00',
      vencimento: '2026-12-20',
    });
    await tela.enviar();
    expect(texto()).toMatch(/Passa do que ainda cabe no honorário \(R\$\s2\.000,00\)\./);

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.patchValue({ valor: '2.000,00', categoria: 'cat1' });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/financeiro/contas-receber' });
    expect(pedido.request.body).toEqual({
      clienteId: 'c1',
      honorarioId: 'h1',
      categoriaId: 'cat1',
      descricao: 'Parcela final',
      valor: 2000,
      vencimento: '2026-12-20',
    });
    pedido.flush({ id: 'k2' });
    await feito;
  });

  it('conta paga só muda a classificação', async () => {
    const { tela, texto } = await abrir('pagar', { id: 'k1' });
    http.expectOne('/api/financeiro/contas-pagar/k1').flush({
      id: 'k1',
      fornecedor: 'Papelaria',
      descricao: 'Toner',
      valor: 100,
      vencimento: '2026-12-01',
      status: 'PAGA',
      categoriaId: null,
      centroCustoId: null,
      parcelamentoId: null,
    });
    await esperar();
    expect(texto()).toContain('Classificar conta a pagar');
    expect(texto()).toContain('só a categoria e o centro de custo podem mudar');
    expect(texto()).not.toContain('Fornecedor');

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.controls.categoria.setValue('cat1');
    const feito = tela.enviar();
    const pedido = http.expectOne({
      method: 'PUT',
      url: '/api/financeiro/contas-pagar/k1/classificacao',
    });
    expect(pedido.request.body).toEqual({ categoriaId: 'cat1' });
    pedido.flush({ id: 'k1' });
    await feito;
  });

  it('cria a categoria sem sair do formulário e já a escolhe', async () => {
    const { tela } = await abrir('receber');
    tela.criandoCategoria.set(true);
    tela.novaCategoria.setValue(' Consultas ');
    const feito = tela.criarCategoria();
    const pedido = http.expectOne({ method: 'POST', url: '/api/financeiro/categorias' });
    expect(pedido.request.body).toEqual({ nome: 'Consultas', tipo: 'RECEITA' });
    pedido.flush({ id: 'cat2', nome: 'Consultas', tipo: 'RECEITA' });
    await feito;
    expect(tela.form.controls.categoria.value).toBe('cat2');
    expect(tela.categorias().map((c) => c.nome)).toEqual(['Consultas', 'Honorários']);
  });

  it('parcelar: prévia ao vivo, botão Criar N contas e envia o parcelamento', async () => {
    const { tela, texto } = await abrir('pagar', { parcelar: '3' });
    expect(tela.form.controls.parcelas.value).toBe(3);
    tela.form.patchValue({
      fornecedor: 'Papelaria Central',
      descricao: 'Computadores',
      valor: '1.000,00',
      vencimento: '2027-01-10',
    });
    expect(texto()).toMatch(/Computadores \(1\/3\)\s?10\/01\/2027\s?R\$\s333,34/);
    expect(texto()).toContain('Criar 3 contas');

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const feito = tela.enviar();
    const pedido = http.expectOne({
      method: 'POST',
      url: '/api/financeiro/contas-pagar/parcelamentos',
    });
    expect(pedido.request.body).toEqual({
      descricao: 'Computadores',
      valorTotal: 1000,
      primeiroVencimento: '2027-01-10',
      parcelas: 3,
      fornecedor: 'Papelaria Central',
      categoriaId: undefined,
      centroCustoId: undefined,
    });
    pedido.flush({ id: 'pc1', parcelas: [{ id: 'k1' }, { id: 'k2' }, { id: 'k3' }] });
    await feito;
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/financeiro/a-pagar', 'k1']);
  });
});
