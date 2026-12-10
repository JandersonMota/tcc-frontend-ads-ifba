import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificacaoResponse } from '../api/models/notificacao-response';
import { NaoLidas } from './nao-lidas';
import { Notificacoes, destino, haQuanto, porDia } from './notificacoes';

const esperar = () => new Promise((r) => setTimeout(r));
const notificacao = (id: string, extra: Partial<NotificacaoResponse> = {}) =>
  ({
    id,
    tipo: 'ATIVIDADE_DELEGADA',
    entidade: 'ATIVIDADE',
    entidadeId: 'a1',
    itemId: null,
    autorId: 'u2',
    lida: false,
    lidaEm: null,
    mensagem: `Rafael delegou a você a atividade ${id}.`,
    ocorridaEm: new Date().toISOString(),
    ...extra,
  }) as NotificacaoResponse;
const pagina = (content: unknown[]) => ({
  content,
  page: { totalElements: content.length, number: 0, size: 100, totalPages: 1 },
});

describe('regras das notificações', () => {
  it('leva à atividade (comentário na aba Comentários) ou aos prazos do processo', () => {
    expect(destino(notificacao('n'))).toEqual({ link: ['/atividades', 'a1'], aba: undefined });
    expect(destino(notificacao('n', { tipo: 'ATIVIDADE_COMENTADA' })).aba).toBe('comentarios');
    expect(
      destino(
        notificacao('n', { tipo: 'PRAZO_ATRIBUIDO', entidade: 'PROCESSO', entidadeId: 'p1' }),
      ),
    ).toEqual({ link: ['/processos', 'p1'], aba: 'prazos' });
  });

  it('diz há quanto tempo', () => {
    const agora = new Date('2026-12-09T12:00:00Z');
    expect(haQuanto(agora, '2026-12-09T11:59:40Z')).toBe('agora');
    expect(haQuanto(agora, '2026-12-09T11:55:00Z')).toBe('há 5 min');
    expect(haQuanto(agora, '2026-12-09T09:00:00Z')).toBe('há 3 h');
    expect(haQuanto(agora, '2026-12-07T12:00:00Z')).toBe('há 2 dias');
  });

  it('agrupa por dia: Hoje, Ontem e a data', () => {
    const agora = new Date(2026, 11, 9, 12);
    const grupos = porDia(
      [
        notificacao('a', { ocorridaEm: new Date(2026, 11, 9, 10).toISOString() }),
        notificacao('b', { ocorridaEm: new Date(2026, 11, 8, 23).toISOString() }),
        notificacao('c', { ocorridaEm: new Date(2026, 11, 1, 8).toISOString() }),
      ],
      agora,
    );
    expect(grupos.map((g) => `${g.titulo}:${g.itens.map((n) => n.id)}`)).toEqual([
      'Hoje:a',
      'Ontem:b',
      '01/12/2026:c',
    ]);
  });
});

describe('Notificacoes', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir(lista: NotificacaoResponse[], filtro?: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Notificacoes);
    if (filtro) fixture.componentRef.setInput('filtro', filtro);
    fixture.detectChanges();
    const pedido = http.expectOne((r) => r.url === '/api/notificacoes');
    pedido.flush(pagina(lista));
    await esperar();
    contagem(lista.filter((n) => !n.lida).length);
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto, pedido };
  }
  const contagem = (naoLidas: number) =>
    http.expectOne('/api/notificacoes/contagem').flush({ naoLidas });

  afterEach(() => http.verify());

  it('mostra as não lidas por padrão, com marcador e contagem', async () => {
    const { texto, pedido } = await abrir([notificacao('n1'), notificacao('n2')]);
    expect(pedido.request.params.get('lida')).toBe('false');
    expect(texto()).toContain('Hoje');
    expect(texto()).toContain('não lida:');
    expect(texto()).toContain('Não lidas (2)');
    expect(texto()).toContain('Marcar todas como lidas');
    expect(TestBed.inject(NaoLidas).total()).toBe(2);
  });

  it('vazia: "Você está em dia." e o rodapé dos 90 dias', async () => {
    const { texto } = await abrir([]);
    expect(texto()).toContain('Você está em dia.');
    expect(texto()).toContain('apagadas depois de 90 dias');
    expect(texto()).not.toContain('Marcar todas');
  });

  it('Todas não filtra por lida', async () => {
    const { pedido } = await abrir([notificacao('n1', { lida: true })], 'todas');
    expect(pedido.request.params.has('lida')).toBe(false);
  });

  it('abrir marca como lida e atualiza o sino, sem recarregar a lista', async () => {
    const { tela } = await abrir([notificacao('n1')]);
    tela.abrir(tela.grupos()[0].itens[0]);
    http.expectOne({ method: 'POST', url: '/api/notificacoes/n1/marcar-como-lida' }).flush('');
    await esperar();
    contagem(0);
    await esperar();
    expect(TestBed.inject(NaoLidas).total()).toBe(0);
  });

  it('marcar todas chama a API e recarrega', async () => {
    const { tela } = await abrir([notificacao('n1')]);
    const feito = tela.marcarTodas();
    http.expectOne({ method: 'POST', url: '/api/notificacoes/marcar-todas-como-lidas' }).flush('');
    await esperar();
    http.expectOne((r) => r.url === '/api/notificacoes').flush(pagina([]));
    await esperar();
    contagem(0);
    await feito;
  });
});
