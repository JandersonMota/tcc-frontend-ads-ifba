import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { Sessao } from '../nucleo/sessao/sessao';
import { somarDias } from '../compartilhado/formatos';
import { Agenda, Item, agrupar } from './agenda';

const esperar = () => new Promise((r) => setTimeout(r));
const hoje = new Date().toLocaleDateString('sv-SE');
const pagina = (content: unknown[]) => ({
  content,
  page: { totalElements: content.length, number: 0, size: 100, totalPages: 1 },
});
const prazo = (id: string, dataFim: string, responsavelId = 'u1') => ({
  id,
  descricao: `Prazo ${id}`,
  dataFim,
  prioridade: 'MEDIA',
  responsavelId,
  status: 'PENDENTE',
  vencido: dataFim < hoje,
});

describe('agrupar', () => {
  const p = (id: string, dia: string) =>
    ({ tipo: 'prazo', dia, prazo: { id }, processo: {} }) as unknown as Item;
  const a = (id: string, dataHora: string) =>
    ({
      tipo: 'audiencia',
      dia: dataHora.slice(0, 10),
      audiencia: { id, dataHora },
      processo: {},
    }) as unknown as Item;

  it('separa vencidos, hoje e os dias seguintes, até o fim da janela', () => {
    const grupos = agrupar(
      [
        p('fora', '2026-12-20'),
        p('amanha', '2026-12-10'),
        a('hoje-tarde', '2026-12-09T14:30:00'),
        p('hoje', '2026-12-09'),
        p('velho', '2026-12-01'),
        a('passada', '2026-12-08T10:00:00'),
      ],
      '2026-12-09',
      '2026-12-16',
    );
    expect(grupos.map((g) => g.titulo)).toEqual([
      'Vencidos',
      'Hoje · qua 09/12',
      'Amanhã · qui 10/12',
    ]);
    expect(grupos[1].itens.map((i) => (i.tipo === 'prazo' ? i.prazo.id : i.audiencia.id))).toEqual([
      'hoje-tarde',
      'hoje',
    ]);
  });

  it('soma dias atravessando o mês', () => {
    expect(somarDias('2026-12-28', 7)).toBe('2027-01-04');
  });
});

describe('Agenda', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u1',
      nome: 'Helena',
      permissoes: ['PROCESSO_VISUALIZAR', 'PROCESSO_EDITAR'],
    } as never);
    const fixture = TestBed.createComponent(Agenda);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/api/processos')
      .flush(
        pagina([
          { id: 'p1', numeroCnj: '0001234-91.2026.8.05.0001', status: 'ATIVO' },
          { id: 'p2', numeroCnj: '0009876-36.2026.8.05.0001', status: 'DESATIVADO' },
        ]),
      );
    await esperar();
    // Só o processo não desativado é consultado.
    http
      .expectOne((r) => r.url === '/api/processos/p1/prazos')
      .flush([prazo('z1', '2026-01-05'), prazo('z2', somarDias(hoje, 2), 'u9')]);
    http.expectOne((r) => r.url === '/api/processos/p1/audiencias').flush([]);
    http.expectNone((r) => r.url.startsWith('/api/processos/p2/'));
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('lista os prazos agrupados e filtra "só os meus"', async () => {
    const { tela, texto } = await abrir();
    expect(texto()).toContain('Vencidos');
    expect(texto()).toContain('Prazo z1');
    expect(texto()).toContain('Prazo z2');
    tela.soOsMeus.set(true);
    expect(texto()).not.toContain('Prazo z2');
    tela.filtro.set('audiencias');
    expect(texto()).toContain('Nada agendado até');
  });

  it('cumprir tira o prazo da lista e Desfazer o reabre', async () => {
    const { tela } = await abrir();
    const desfazer = new Subject<void>();
    vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockReturnValue({
      onAction: () => desfazer,
    } as never);
    const item = tela.itens().find((i) => i.tipo === 'prazo' && i.prazo.id === 'z1')!;
    const feito = tela.cumprir(item as Item & { tipo: 'prazo' });
    http.expectOne({ method: 'POST', url: '/api/processos/p1/prazos/z1/cumprir' }).flush({});
    await feito;
    expect(tela.itens()).not.toContain(item);

    desfazer.next();
    http.expectOne({ method: 'POST', url: '/api/processos/p1/prazos/z1/reabrir' }).flush({});
    await esperar();
    expect(tela.itens()).toContain(item);
  });
});
