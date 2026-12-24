import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { ContratoResponse } from '../../api/models/contrato-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { FichaDoHonorario, resumoDoHonorario } from './ficha-do-honorario';
import { Honorarios } from './honorarios';
import { NovoHonorario, contratosCabiveis } from './novo-honorario';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({ content, page: { totalElements: content.length } });
const honorario = {
  id: 'h1',
  descricao: 'Honorários iniciais',
  clienteId: 'c1',
  processoId: 'p1',
  contratoId: null,
  tipo: 'PARCELADO',
  valor: 6000,
};
const texto = (el: HTMLElement) => el.textContent?.replace(/\s+/g, ' ') ?? '';

function preparar(permissoes: string[]) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.inject(Sessao).perfil.set({ id: 'u1', permissoes } as never);
  return TestBed.inject(HttpTestingController);
}

describe('regras dos honorários', () => {
  it('cobrado ignora as canceladas; a cobrar é o que ainda não virou conta', () => {
    const contas = [
      { valor: 2000, valorPago: 2000, status: 'PAGA' },
      { valor: 2000, valorPago: 500, status: 'ABERTA' },
      { valor: 1000, valorPago: 0, status: 'CANCELADA' },
    ] as ContaReceberResponse[];
    expect(resumoDoHonorario(6000, contas)).toEqual({
      cobrado: 4000,
      recebido: 2500,
      aCobrar: 2000,
    });
  });

  it('só contratos vigentes, sem processo ou do processo escolhido', () => {
    const contratos = [
      { id: 'a', status: 'VIGENTE', processoId: null },
      { id: 'b', status: 'VIGENTE', processoId: 'p1' },
      { id: 'c', status: 'VIGENTE', processoId: 'p2' },
      { id: 'd', status: 'ENCERRADO', processoId: null },
    ] as ContratoResponse[];
    expect(contratosCabiveis(contratos, 'p1').map((c) => c.id)).toEqual(['a', 'b']);
  });
});

describe('telas de honorários', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  afterEach(() => http.verify());

  it('lista com o filtro de tipo e os nomes de cliente e processo', async () => {
    http = preparar(['FINANCEIRO_VISUALIZAR', 'CLIENTE_VISUALIZAR', 'PROCESSO_VISUALIZAR']);
    const fixture = TestBed.createComponent(Honorarios);
    fixture.componentRef.setInput('tipo', 'PARCELADO');
    fixture.detectChanges();
    const pedido = http.expectOne((r) => r.url === '/api/financeiro/honorarios');
    expect(pedido.request.params.get('tipo')).toBe('PARCELADO');
    pedido.flush(pagina([honorario]));
    http
      .expectOne((r) => r.url === '/api/clientes')
      .flush(pagina([{ id: 'c1', nome: 'Ana Souza' }]));
    http
      .expectOne((r) => r.url === '/api/processos')
      .flush(pagina([{ id: 'p1', numeroCnj: '0001234-91.2026.8.05.0001' }]));
    await esperar();
    fixture.detectChanges();
    const t = texto(fixture.nativeElement);
    expect(t).toContain('1 honorário');
    expect(t).toContain('Ana Souza');
    expect(t).toContain('0001234-91.2026.8.05.0001');
    expect(t).toContain('Parcelado');
  });

  it('ficha mostra cobrado × recebido × a cobrar e as contas', async () => {
    http = preparar(['FINANCEIRO_VISUALIZAR', 'FINANCEIRO_CRIAR']);
    const fixture = TestBed.createComponent(FichaDoHonorario);
    fixture.componentRef.setInput('id', 'h1');
    fixture.detectChanges();
    http.expectOne('/api/financeiro/honorarios/h1').flush(honorario);
    await esperar();
    http
      .expectOne((r) => r.url === '/api/financeiro/contas-receber')
      .flush(
        pagina([
          {
            id: 'k1',
            descricao: 'Parcela 1',
            vencimento: '2026-11-03',
            valor: 2000,
            valorPago: 2000,
            saldo: 0,
            status: 'PAGA',
          },
        ]),
      );
    http.expectOne('/api/clientes/c1').flush({ nome: 'Ana Souza' });
    http.expectOne('/api/processos/p1').flush({ numeroCnj: '0001234-91.2026.8.05.0001' });
    await esperar();
    fixture.detectChanges();
    const t = texto(fixture.nativeElement);
    expect(t).toMatch(/Cobrado\s?R\$\s2\.000,00/);
    expect(t).toMatch(/A cobrar\s?R\$\s4\.000,00/);
    expect(t).toContain('Parcela 1');
    expect(t).toContain('Nova conta deste honorário');
    // Com contas, não há Excluir (a API recusaria).
    expect(t).not.toContain('Excluir');
  });

  it('formulário: cliente → processos e contratos; limita ao disponível no contrato', async () => {
    http = preparar(['FINANCEIRO_CRIAR']);
    const fixture = TestBed.createComponent(NovoHonorario);
    fixture.detectChanges();
    const tela = fixture.componentInstance;
    http.expectOne((r) => r.url === '/api/processos').flush(pagina([]));

    const escolha = tela.escolherCliente({ id: 'c1', nome: 'Ana Souza' });
    http
      .expectOne((r) => r.url === '/api/clientes/c1/processos')
      .flush(
        pagina([
          { id: 'p1', numeroCnj: '0001', status: 'ATIVO' },
          { id: 'p9', numeroCnj: '0009', status: 'DESATIVADO' },
        ]),
      );
    const contratos = http.expectOne((r) => r.url === '/api/financeiro/contratos');
    expect(contratos.request.params.getAll('status')).toEqual(['VIGENTE']);
    contratos.flush(
      pagina([
        {
          id: 'ct1',
          objeto: 'Ação trabalhista',
          status: 'VIGENTE',
          processoId: null,
          valor: 10000,
          valorDisponivel: 3000,
        },
      ]),
    );
    await escolha;
    // Desativado não entra; com um processo só, ele já vem escolhido.
    expect(tela.processos().map((p) => p.id)).toEqual(['p1']);
    expect(tela.form.controls.processo.value).toBe('p1');

    tela.form.patchValue({ contrato: 'ct1', valor: '3.500,00', descricao: 'Fase de conhecimento' });
    await esperar();
    await tela.enviar();
    fixture.detectChanges();
    expect(texto(fixture.nativeElement)).toMatch(
      /Passa do disponível no contrato \(R\$\s3\.000,00\)\./,
    );

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.patchValue({ valor: '3.000,00' });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/financeiro/honorarios' });
    expect(pedido.request.body).toEqual({
      clienteId: 'c1',
      processoId: 'p1',
      tipo: 'FIXO',
      valor: 3000,
      descricao: 'Fase de conhecimento',
      contratoId: 'ct1',
    });
    pedido.flush({ id: 'h2' });
    await feito;
  });

  it('formulário: o seletor de processo abre sem cliente e traz o cliente do processo', async () => {
    http = preparar(['FINANCEIRO_CRIAR']);
    const fixture = TestBed.createComponent(NovoHonorario);
    fixture.detectChanges();
    const tela = fixture.componentInstance;
    const ana = { id: 'c1', nome: 'Ana Souza' };
    const p1 = { id: 'p1', numeroCnj: '0001', status: 'ATIVO', clientes: [ana] };
    const p2 = { ...p1, id: 'p2', numeroCnj: '0002', clientes: [ana, { id: 'c2', nome: 'Beto' }] };
    http.expectOne((r) => r.url === '/api/processos').flush(pagina([p1, p2]));
    await esperar();
    fixture.detectChanges();

    const escolher = async (numero: string) => {
      fixture.nativeElement.querySelector('.mat-mdc-select-trigger').click();
      fixture.detectChanges();
      const opcoes = [...document.querySelectorAll<HTMLElement>('mat-option')];
      opcoes.find((o) => o.textContent?.includes(numero))!.click();
      await esperar();
      fixture.detectChanges();
    };

    // Com mais de um cliente, eles viram sugestões.
    await escolher('0002');
    expect(tela.clienteEscolhido()).toBeNull();
    expect(tela.sugestoes().map((c) => c.id)).toEqual(['c1', 'c2']);

    // Com um só, ele vem escolhido e o processo continua.
    await escolher('0001');
    expect(tela.clienteEscolhido()).toEqual(ana);
    http.expectOne((r) => r.url === '/api/clientes/c1/processos').flush(pagina([p1, p2]));
    http.expectOne((r) => r.url === '/api/financeiro/contratos').flush(pagina([]));
    await esperar();
    expect(tela.form.controls.processo.value).toBe('p1');
  });
});
