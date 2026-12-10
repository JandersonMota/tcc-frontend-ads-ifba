import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Caixa, outroMes } from './caixa';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({ content, page: { totalElements: content.length } });
const lancamento = (extra: Record<string, unknown>) => ({
  id: 'l1',
  descricao: 'Lançamento',
  valor: 100,
  data: '2026-11-05',
  origem: 'AVULSA',
  categoriaId: null,
  centroCustoId: null,
  pagamentoId: null,
  ...extra,
});

describe('outroMes', () => {
  it('atravessa a virada do ano', () => {
    expect(outroMes('2026-01', -1)).toBe('2025-12');
    expect(outroMes('2026-12', 1)).toBe('2027-01');
  });
});

describe('Caixa', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let dialogo: { open: ReturnType<typeof vi.fn> };
  afterEach(() => http.verify());

  async function abrir() {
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
    TestBed.inject(Sessao).perfil.set({
      id: 'u1',
      permissoes: [
        'FINANCEIRO_VISUALIZAR',
        'FINANCEIRO_CRIAR',
        'FINANCEIRO_EDITAR',
        'FINANCEIRO_EXCLUIR',
      ],
    } as never);
    const fixture = TestBed.createComponent(Caixa);
    fixture.componentRef.setInput('mes', '2026-11');
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/financeiro/categorias').flush([]);
    http.expectOne((r) => r.url === '/api/financeiro/centros-custo').flush([]);
    const receitas = http.expectOne((r) => r.url === '/api/financeiro/receitas');
    expect(receitas.request.params.get('dataDe')).toBe('2026-11-01');
    expect(receitas.request.params.get('dataAte')).toBe('2026-11-30');
    receitas.flush(
      pagina([
        lancamento({ id: 'r1', descricao: 'Consulta avulsa', valor: 300 }),
        lancamento({
          id: 'r2',
          descricao: 'Honorários (1/3)',
          valor: 2000,
          origem: 'PAGAMENTO',
          pagamentoId: 'pg1',
        }),
      ]),
    );
    http
      .expectOne((r) => r.url === '/api/financeiro/despesas')
      .flush(pagina([lancamento({ id: 'd1', descricao: 'Custas', valor: 500.5 })]));
    await esperar();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      tela: fixture.componentInstance,
      el,
      texto: () => el.textContent?.replace(/\s+/g, ' ') ?? '',
    };
  }

  it('soma receitas e despesas do mês e mostra o saldo', async () => {
    const { tela, texto } = await abrir();
    expect(tela.totalReceitas()).toBe(2300);
    expect(tela.totalDespesas()).toBe(500.5);
    expect(texto()).toMatch(/Saldo do mês\s?R\$\s1\.799,50/);
  });

  it('lançamento de pagamento não tem ações e explica como alterar', async () => {
    const { el, texto } = await abrir();
    expect(texto()).toContain(
      'Gerada por recebimento de conta. Para alterar, estorne o pagamento na conta.',
    );
    const acoes = [...el.querySelectorAll('[aria-label^="Ações de"]')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(acoes).toEqual(['Ações de Consulta avulsa', 'Ações de Custas']);
  });

  it('excluir confirma, chama a API da despesa e recarrega', async () => {
    const { tela } = await abrir();
    const feito = tela.excluir('DESPESA', tela.despesas()[0]);
    await esperar();
    expect(dialogo.open.mock.calls[0][1].data.titulo).toMatch(
      /^Excluir a despesa "Custas" de R\$\s500,50\?$/,
    );
    http.expectOne({ method: 'DELETE', url: '/api/financeiro/despesas/d1' }).flush('');
    await esperar();
    http.expectOne((r) => r.url === '/api/financeiro/receitas').flush(pagina([]));
    http.expectOne((r) => r.url === '/api/financeiro/despesas').flush(pagina([]));
    await feito;
    expect(tela.saldo()).toBe(0);
  });
});
