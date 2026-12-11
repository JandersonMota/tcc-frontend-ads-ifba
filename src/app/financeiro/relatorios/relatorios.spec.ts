import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Relatorios, agrupamentoPara, periodoDoAtalho } from './relatorios';

const esperar = () => new Promise((r) => setTimeout(r));

describe('períodos dos relatórios', () => {
  it('atalhos', () => {
    expect(periodoDoAtalho('mes', '2026-02-10')).toEqual({ de: '2026-02-01', ate: '2026-02-28' });
    expect(periodoDoAtalho('mes-passado', '2026-01-10')).toEqual({
      de: '2025-12-01',
      ate: '2025-12-31',
    });
    expect(periodoDoAtalho('ano', '2026-07-01')).toEqual({ de: '2026-01-01', ate: '2026-12-31' });
  });

  it('por dia até 62 dias, por mês até 60 meses, e nada acima disso', () => {
    expect(agrupamentoPara('2026-01-01', '2026-03-03')).toBe('DIA');
    expect(agrupamentoPara('2026-01-01', '2026-12-31')).toBe('MES');
    expect(agrupamentoPara('2022-01-01', '2026-12-31')).toBe('MES');
    expect(agrupamentoPara('2021-12-01', '2026-12-31')).toBeNull();
  });
});

describe('Relatorios', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  afterEach(() => http.verify());

  function abrir(entradas: Record<string, string>) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Relatorios);
    for (const [k, v] of Object.entries(entradas)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  it('fluxo do ano pede por mês e mostra totais e a tabela', async () => {
    const { texto } = abrir({ periodo: 'ano' });
    const pedido = http.expectOne((r) => r.url === '/api/financeiro/relatorios/fluxo-de-caixa');
    expect(pedido.request.params.get('agrupamento')).toBe('MES');
    expect(pedido.request.params.get('dataDe')).toMatch(/^\d{4}-01-01$/);
    pedido.flush({
      agrupamento: 'MES',
      saldoAnterior: 1000,
      linhas: [
        {
          inicio: '2026-01-01',
          fim: '2026-01-31',
          receitas: 5000,
          despesas: 2000,
          saldo: 3000,
          saldoAcumulado: 4000,
          aReceber: 0,
          aPagar: 0,
          saldoProjetado: 4000,
        },
      ],
      totais: {
        receitas: 5000,
        despesas: 2000,
        saldo: 3000,
        saldoFinal: 4000,
        aReceber: 0,
        aPagar: 0,
        saldoProjetadoFinal: 4000,
      },
    });
    await esperar();
    expect(texto()).toMatch(/Saldo final\s?R\$\s4\.000,00/);
    expect(texto()).toContain('Ver como tabela');
    expect(texto()).toContain('Acumulado');
  });

  it('por centro de custo mostra o resultado negativo e o total', async () => {
    const { texto } = abrir({ relatorio: 'centro' });
    http
      .expectOne((r) => r.url === '/api/financeiro/relatorios/por-centro-custo')
      .flush({
        receitas: 100,
        despesas: 300,
        saldo: -200,
        itens: [{ centroCustoId: null, nome: null, receitas: 100, despesas: 300, saldo: -200 }],
      });
    await esperar();
    expect(texto()).toContain('Sem centro de custo');
    expect(texto()).toMatch(/Total\s?R\$\s100,00\s?R\$\s300,00\s?-R\$\s200,00/);
  });

  it('personalizado com o fim antes do início avisa e não consulta', () => {
    const { texto } = abrir({ periodo: 'personalizado', de: '2026-05-10', ate: '2026-05-01' });
    expect(texto()).toContain('O fim do período não pode ser antes do início.');
  });
});
