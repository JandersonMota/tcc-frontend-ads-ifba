import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Contratos } from './contratos';
import { FichaDoContrato } from './ficha-do-contrato';
import { NovoContrato } from './novo-contrato';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({ content, page: { totalElements: content.length } });
const contrato = (extra: Record<string, unknown> = {}) => ({
  id: 'ct1',
  clienteId: 'c1',
  processoId: null,
  objeto: 'Ação trabalhista',
  valor: 10000,
  valorHonorarios: 6000,
  valorDisponivel: 4000,
  inicio: '2026-01-10',
  fim: '2026-11-30',
  status: 'VIGENTE',
  vencido: true,
  ...extra,
});
const texto = (el: HTMLElement) => el.textContent?.replace(/\s+/g, ' ') ?? '';

function preparar(permissoes: string[]) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: MatDialog,
        useValue: { open: vi.fn(() => ({ afterClosed: () => of('confirmar') })) },
      },
    ],
  });
  TestBed.inject(Sessao).perfil.set({ id: 'u1', permissoes } as never);
  return TestBed.inject(HttpTestingController);
}

describe('contratos', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  afterEach(() => http.verify());

  it('lista: o filtro Vencidos pede vencido=true e mostra o badge', async () => {
    http = preparar(['FINANCEIRO_VISUALIZAR']);
    const fixture = TestBed.createComponent(Contratos);
    fixture.componentRef.setInput('filtro', 'vencidos');
    fixture.detectChanges();
    const pedido = http.expectOne((r) => r.url === '/api/financeiro/contratos');
    expect(pedido.request.params.get('vencido')).toBe('true');
    expect(pedido.request.params.has('status')).toBe(false);
    pedido.flush(pagina([contrato()]));
    await esperar();
    fixture.detectChanges();
    const t = texto(fixture.nativeElement);
    expect(t).toContain('1 contrato');
    expect(t).toContain('Vencido');
    expect(t).toMatch(/R\$\s4\.000,00/);
  });

  it('ficha: valores, aviso de vencido e Encerrar chama a API', async () => {
    http = preparar(['FINANCEIRO_VISUALIZAR', 'FINANCEIRO_EDITAR']);
    const fixture = TestBed.createComponent(FichaDoContrato);
    fixture.componentRef.setInput('id', 'ct1');
    fixture.detectChanges();
    http.expectOne('/api/financeiro/contratos/ct1').flush(contrato());
    await esperar();
    http
      .expectOne((r) => r.url === '/api/financeiro/honorarios')
      .flush(pagina([{ id: 'h1', descricao: 'Fase de conhecimento', tipo: 'FIXO', valor: 6000 }]));
    http.expectOne('/api/clientes/c1').flush({ nome: 'Ana Souza' });
    await esperar();
    fixture.detectChanges();
    const t = texto(fixture.nativeElement);
    http.expectOne((r) => r.url === '/api/financeiro/contratos/ct1/documentos').flush(pagina([]));
    expect(t).toMatch(/Em honorários\s?R\$\s6\.000,00/);
    expect(t).toMatch(/Disponível\s?R\$\s4\.000,00/);
    expect(t).toContain('A vigência terminou em 30/11/2026');
    expect(t).toContain('Fase de conhecimento');
    expect(t).toContain('Todos os processos do cliente');

    const feito = fixture.componentInstance.mudar('encerrar');
    await esperar();
    http
      .expectOne({ method: 'POST', url: '/api/financeiro/contratos/ct1/encerrar' })
      .flush(contrato({ status: 'ENCERRADO', vencido: false }));
    await feito;
    fixture.detectChanges();
    expect(texto(fixture.nativeElement)).toContain('Encerrado');
    expect(texto(fixture.nativeElement)).not.toContain('A vigência terminou');
  });

  it('formulário: fim antes do início é recusado; envia o contrato', async () => {
    http = preparar(['FINANCEIRO_CRIAR']);
    const fixture = TestBed.createComponent(NovoContrato);
    fixture.detectChanges();
    const tela = fixture.componentInstance;
    const escolha = tela.escolherCliente({ id: 'c1', nome: 'Ana Souza' });
    http.expectOne((r) => r.url === '/api/clientes/c1/processos').flush(pagina([]));
    await escolha;

    tela.form.patchValue({
      objeto: 'Ação trabalhista',
      valor: '10.000,00',
      inicio: '2026-12-01',
      fim: '2026-11-01',
    });
    expect(tela.form.controls.fim.hasError('antesDoInicio')).toBe(true);

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.patchValue({ fim: '' });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/financeiro/contratos' });
    expect(pedido.request.body).toEqual({
      clienteId: 'c1',
      processoId: undefined,
      objeto: 'Ação trabalhista',
      valor: 10000,
      inicio: '2026-12-01',
      fim: undefined,
    });
    pedido.flush({ id: 'ct2' });
    await feito;
  });
});
