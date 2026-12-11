import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { somarDias } from '../../compartilhado/formatos';
import { Sessao } from '../../nucleo/sessao/sessao';
import { acoes } from '../transicoes';
import { ListaDeAtividades, porUrgencia } from './lista-de-atividades';

const esperar = () => new Promise((r) => setTimeout(r));
const hoje = new Date().toLocaleDateString('sv-SE');
const pagina = (content: unknown[], total = content.length) => ({
  content,
  page: { totalElements: total, number: 0, size: 200, totalPages: 1 },
});
const atividade = (id: string, extra: Partial<AtividadeResponse> = {}) =>
  ({
    id,
    titulo: `Atividade ${id}`,
    status: 'A_FAZER',
    prioridade: 'MEDIA',
    prazo: null,
    responsavelId: 'u1',
    ...extra,
  }) as AtividadeResponse;

describe('regras das atividades', () => {
  it('só oferece as transições válidas de cada status', () => {
    expect(acoes('A_FAZER')).toEqual({ primaria: 'iniciar', outras: ['bloquear', 'cancelar'] });
    expect(acoes('BLOQUEADA')).toEqual({ primaria: 'desbloquear', outras: ['cancelar'] });
    expect(acoes('CONCLUIDA')).toEqual({ outras: ['reabrir'] });
    expect(acoes('CANCELADA')).toEqual({ outras: [] });
  });

  it('agrupa por urgência e omite os grupos vazios', () => {
    const grupos = porUrgencia(
      [
        atividade('a', { prazo: '2026-12-01' }),
        atividade('h', { prazo: '2026-12-09' }),
        atividade('s', { prazo: '2026-12-16' }),
        atividade('d', { prazo: '2026-12-17' }),
        atividade('n'),
      ],
      '2026-12-09',
    );
    expect(grupos.map((g) => `${g.titulo}:${g.itens.map((i) => i.id)}`)).toEqual([
      'Atrasadas:a',
      'Hoje:h',
      'Esta semana:s',
      'Depois:d',
      'Sem prazo:n',
    ]);
  });
});

describe('ListaDeAtividades', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir(visao?: string, atividades = [atividade('a1')], fila = 0) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u1',
      nome: 'Lucas',
      permissoes: ['ATIVIDADE_VISUALIZAR'],
    } as never);
    const fixture = TestBed.createComponent(ListaDeAtividades);
    if (visao) fixture.componentRef.setInput('visao', visao);
    fixture.detectChanges();
    const pedidos = http.match((r) => r.url === '/api/atividades');
    const doFila = (p: (typeof pedidos)[number]) =>
      p.request.params.get('responsavel') === 'nenhum' && p.request.params.get('size') === '1';
    pedidos.find(doFila)!.flush(pagina([], fila));
    const outros = pedidos.filter((p) => !doFila(p));
    for (const p of outros) p.flush(pagina(p === outros[0] ? atividades : []));
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto, pedidos: outros };
  }

  afterEach(() => http.verify());

  it('Minhas: pede as do usuário e mostra a ação primária na linha', async () => {
    const { texto, pedidos } = await abrir(undefined, [
      atividade('a1', { prazo: somarDias(hoje, -1), prioridade: 'ALTA' }),
      atividade('a2', { status: 'EM_ANDAMENTO' }),
    ]);
    expect(pedidos[0].request.params.get('responsavel')).toBe('eu');
    expect(texto()).toContain('Atrasadas (1)');
    expect(texto()).toContain('venceu ontem');
    expect(texto()).toContain('Iniciar');
    expect(texto()).toContain('Concluir');
    // Fila vazia: a aba não aparece.
    expect(texto()).not.toContain('Fila das minhas equipes');
  });

  it('Minhas vazia comemora e aponta para a fila', async () => {
    const { texto } = await abrir(undefined, [], 3);
    expect(texto()).toContain('Nada pendente para você.');
    expect(texto()).toContain('Ver a fila das minhas equipes (3)');
  });

  it('concluir tira a linha na hora e oferece Reabrir', async () => {
    const { tela } = await abrir(undefined, [atividade('a2', { status: 'EM_ANDAMENTO' })]);
    const aviso = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    const feito = tela.transicao(tela.atividades()[0], 'concluir');
    expect(tela.atividades()).toEqual([]);
    http.expectOne({ method: 'POST', url: '/api/atividades/a2/concluir' }).flush('');
    await esperar();
    for (const p of http.match((r) => r.url === '/api/atividades')) p.flush(pagina([]));
    await feito;
    expect(aviso).toHaveBeenCalledWith('Atividade concluída.', 'Reabrir', expect.anything());
  });

  it('Todas: quadro com pendentes e concluídas recentes, sem a coluna Cancelada', async () => {
    const { texto, pedidos } = await abrir('todas', [
      atividade('t1'),
      atividade('t2', { status: 'BLOQUEADA', responsavelId: null }),
    ]);
    expect(pedidos.map((p) => p.request.params.getAll('status'))).toEqual([
      ['A_FAZER', 'EM_ANDAMENTO', 'REFAZER', 'BLOQUEADA'],
      ['CONCLUIDA'],
    ]);
    expect(texto()).toContain('Concluída (recentes)');
    expect(texto()).not.toContain('Cancelada');
    expect(texto()).toContain('Na fila da equipe');
    // Sem ser o responsável nem ter ATIVIDADE_EDITAR, não muda o status de outra pessoa.
    expect(texto()).not.toContain('Desbloquear');
  });

  it('Fila: Assumir chama a API e recarrega', async () => {
    const { tela, texto } = await abrir('fila', [atividade('f1', { responsavelId: null })], 1);
    expect(texto()).toContain('Fila das minhas equipes (1)');
    const feito = tela.assumir(tela.atividades()[0]);
    http.expectOne({ method: 'POST', url: '/api/atividades/f1/assumir' }).flush('');
    await esperar();
    for (const p of http.match((r) => r.url === '/api/atividades')) p.flush(pagina([]));
    await feito;
  });
});
