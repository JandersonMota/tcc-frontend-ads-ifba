import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PainelResponse } from '../api/models/painel-response';
import { quando } from '../compartilhado/formatos';
import { Painel, mesAnterior } from './painel';

registerLocaleData(localePt);

function resposta(mudancas: Partial<PainelResponse> = {}): PainelResponse {
  return {
    hoje: '2026-12-07',
    clientes: { ativos: 87 },
    processos: { ativos: 142, suspensos: 6, desativados: 3 },
    atividades: {
      pendentes: 13,
      minhasPendentes: 12,
      prazos: { vencidos: 3, proximos: 4, ate: '2026-12-14' },
      minhas: [
        {
          id: 'a1',
          titulo: 'Petição inicial',
          status: 'A_FAZER',
          prioridade: 'ALTA',
          prazo: '2026-12-04',
          atrasada: true,
        },
      ],
    },
    agenda: {
      ate: '2026-12-14',
      prazos: { vencidos: 2, proximos: 5 },
      audiencias: {
        proximas: 1,
        lista: [
          {
            id: 'h1',
            processoId: 'p1',
            numeroCnj: '0001234-91.2026.8.05.0001',
            tipo: 'CONCILIACAO',
            dataHora: '2026-12-08T14:30:00-03:00',
            local: 'TRT5',
          },
        ],
      },
    },
    financeiro: {
      periodo: { de: '2026-12-01', ate: '2026-12-31' },
      receitas: 32400,
      despesas: 11900,
      saldo: 20500,
      aReceber: { contas: 4, emAberto: 18000, atrasadas: 2, atrasado: 4500 },
      aPagar: { contas: 1, emAberto: 6200, atrasadas: 0, atrasado: 0 },
      contasPendentes: [],
      vencimentoAte: '2026-12-14',
    },
    ...mudancas,
  };
}

// O primeiro teste compila o Material (select, ícones) e passou de 5 s numa rodada local.
describe('Painel', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir(corpo: PainelResponse | null, status = 200) {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Painel],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Painel);
    http.expectOne((r) => r.url === '/api/painel').flush(corpo, { status, statusText: 'x' });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, texto: (fixture.nativeElement as HTMLElement).textContent ?? '' };
  }

  afterEach(() => http.verify());

  it('junta as exceções na faixa "Exige atenção", cada uma com link', async () => {
    const { fixture, texto } = await abrir(resposta());
    expect(texto).toContain('2 prazos vencidos');
    expect(texto).toContain('3 atividades atrasadas');
    expect(texto).toMatch(/R\$\s4\.500 a receber em atraso/);
    const links = [...fixture.nativeElement.querySelectorAll('.atencao a')].map((a: Element) =>
      a.getAttribute('href'),
    );
    expect(links).toEqual(['/agenda', '/atividades', '/financeiro/a-receber?status=ATRASADA']);
  });

  it('mostra os blocos do dia, do escritório e do financeiro', async () => {
    const { texto } = await abrir(resposta());
    expect(texto).toContain('Petição inicial');
    expect(texto).toContain('venceu há 3 dias');
    expect(texto).toContain('Audiência · Conciliação');
    expect(texto).toContain('142 ativos');
    expect(texto).toContain('dezembro de 2026');
    expect(texto).toContain('segunda-feira, 7 de dezembro');
    expect(texto).toMatch(/R\$\s32\.400,00/);
  });

  it('saldo negativo vem em vermelho, com sinal e ícone de alerta', async () => {
    const base = resposta();
    const { fixture } = await abrir(
      resposta({ financeiro: { ...base.financeiro!, despesas: 33000, saldo: -600 } }),
    );
    const saldo = fixture.nativeElement.querySelector('.indicador a.valor-negativo') as HTMLElement;
    expect(saldo.textContent).toMatch(/-R\$\s600,00/);
    expect(saldo.querySelector('mat-icon')?.textContent).toBe('warning');
  });

  it('saldo positivo fica neutro, sem alerta', async () => {
    const { fixture } = await abrir(resposta());
    expect(fixture.nativeElement.querySelector('.valor-negativo')).toBeNull();
  });

  it('sem nada atrasado, a faixa de atenção não aparece', async () => {
    const base = resposta();
    const { fixture } = await abrir(
      resposta({
        agenda: { ...base.agenda, prazos: { vencidos: 0, proximos: 0 } },
        atividades: { ...base.atividades, prazos: { vencidos: 0, proximos: 0, ate: '2026-12-14' } },
        financeiro: null,
      }),
    );
    expect(fixture.nativeElement.querySelector('.atencao')).toBeNull();
  });

  it('sem permissão de financeiro, o bloco não é desenhado', async () => {
    const { texto } = await abrir(resposta({ financeiro: null }));
    expect(texto).not.toContain('Receitas');
  });

  it('no primeiro acesso, mostra só os primeiros passos', async () => {
    const base = resposta();
    const { texto } = await abrir(
      resposta({
        clientes: { ativos: 0 },
        processos: { ativos: 0, suspensos: 0, desativados: 0 },
        atividades: { ...base.atividades, pendentes: 0 },
      }),
    );
    expect(texto).toContain('Primeiros passos');
    expect(texto).toContain('0 de 3 concluídos');
    expect(texto).not.toContain('Escritório');
  });

  it('sem DASHBOARD_VISUALIZAR (403), explica em vez de mostrar erro', async () => {
    const { texto } = await abrir(null, 403);
    expect(texto).toContain('Você não tem acesso ao painel');
  });
});

describe('datas do painel', () => {
  it('diz o prazo como as pessoas falam', () => {
    expect(quando('2026-12-07', '2026-12-04')).toBe('venceu há 3 dias');
    expect(quando('2026-12-07', '2026-12-06')).toBe('venceu ontem');
    expect(quando('2026-12-07', '2026-12-07')).toBe('vence hoje');
    expect(quando('2026-12-07', '2026-12-08')).toBe('vence amanhã');
    expect(quando('2026-12-07', '2026-12-10')).toBe('vence em 3 dias');
    expect(quando('2026-12-07', '2026-12-25')).toBe('vence em 25/12');
  });

  it('calcula o mês anterior, inclusive na virada do ano', () => {
    expect(mesAnterior('2026-12-07')).toEqual({ dataDe: '2026-11-01', dataAte: '2026-11-30' });
    expect(mesAnterior('2027-01-15')).toEqual({ dataDe: '2026-12-01', dataAte: '2026-12-31' });
    expect(mesAnterior('2028-03-01')).toEqual({ dataDe: '2028-02-01', dataAte: '2028-02-29' });
  });
});
