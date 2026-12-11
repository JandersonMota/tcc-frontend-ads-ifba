import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { RegistroAuditoriaResponse } from '../../api/models/registro-auditoria-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { DetalheDaAtividade, frase } from './detalhe-da-atividade';

const esperar = () => new Promise((r) => setTimeout(r));
const pagina = (content: unknown[]) => ({
  content,
  page: { totalElements: content.length, number: 0, size: 100, totalPages: 1 },
});
const atividade = (extra: Partial<AtividadeResponse> = {}) =>
  ({
    id: 'a1',
    titulo: 'Protocolar contestação',
    status: 'EM_ANDAMENTO',
    prioridade: 'ALTA',
    prazo: null,
    responsavelId: 'u1',
    processoId: null,
    clienteId: null,
    descricao: 'Prazo de 15 dias.',
    ...extra,
  }) as AtividadeResponse;
const registro = (extra: Partial<RegistroAuditoriaResponse>) =>
  ({ id: 'r', usuarioId: 'u1', antes: null, depois: null, ...extra }) as RegistroAuditoriaResponse;

describe('frase do histórico', () => {
  it('diz quem mudou o status, de qual para qual', () => {
    expect(
      frase(
        registro({
          acao: 'ATIVIDADE_STATUS_ALTERADO',
          antes: { status: 'A_FAZER' },
          depois: { status: 'EM_ANDAMENTO' },
        }),
        { u1: 'Lucas' },
      ),
    ).toBe('Lucas mudou o status de A fazer para Em andamento');
  });

  it('nomeia para quem foi delegada e cai no genérico sem nomes', () => {
    expect(
      frase(registro({ acao: 'ATIVIDADE_DELEGADA', depois: { responsavelId: 'u2' } }), {
        u1: 'Rafael',
        u2: 'Lucas',
      }),
    ).toBe('Rafael delegou a atividade para Lucas');
    expect(frase(registro({ acao: 'ATIVIDADE_COMENTADA' }), {})).toBe('Alguém comentou');
  });
});

describe('DetalheDaAtividade', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir(
    a = atividade(),
    comentarios: unknown[] = [],
    permissoes = ['ATIVIDADE_VISUALIZAR'],
  ) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ id: 'u1', nome: 'Lucas', permissoes } as never);
    const fixture = TestBed.createComponent(DetalheDaAtividade);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
    http.expectOne('/api/atividades/a1').flush(a);
    await esperar();
    fixture.detectChanges(); // inicializa o app-documentos
    http.expectOne('/api/atividades/a1/comentarios?size=100').flush(pagina(comentarios));
    http.expectOne('/api/atividades/a1/historico?size=100').flush(pagina([]));
    http.expectOne((r) => r.url === '/api/atividades/a1/documentos').flush(pagina([]));
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http?.verify());

  it('mostra o cabeçalho, a próxima transição e a conversa', async () => {
    const { texto } = await abrir(atividade(), [
      { id: 'c1', autorId: 'u1', criadoEm: '2026-12-08T10:00:00Z', texto: 'Falta a procuração.' },
    ]);
    expect(texto()).toContain('Protocolar contestação');
    expect(texto()).toContain('Em andamento');
    expect(texto()).toContain('Alta');
    expect(texto()).toContain('Concluir');
    expect(texto()).toContain('Comentários 1');
    expect(texto()).toContain('Falta a procuração.');
  });

  it('bloqueada: faixa com o motivo do último comentário de bloqueio', async () => {
    const { texto } = await abrir(atividade({ status: 'BLOQUEADA' }), [
      { id: 'c1', autorId: 'u1', criadoEm: '2026-12-03T10:00:00Z', texto: 'Bloqueada: sem RG' },
    ]);
    expect(texto()).toContain('Bloqueada desde 03/12');
    expect(texto()).toContain('“sem RG”');
    expect(texto()).toContain('Desbloquear');
  });

  it('bloquear com motivo: bloqueia e comenta "Bloqueada: …"', async () => {
    const { tela } = await abrir();
    await tela.transicao('bloquear');
    expect(tela.bloqueando()).toBe(true);
    tela.motivo.setValue(' Aguardando o cliente ');
    const feito = tela.bloquear();
    http.expectOne({ method: 'POST', url: '/api/atividades/a1/bloquear' }).flush('');
    await esperar();
    http.expectOne('/api/atividades/a1').flush(atividade({ status: 'BLOQUEADA' }));
    await esperar();
    http.expectOne('/api/atividades/a1/historico?size=100').flush(pagina([]));
    const comentario = http.expectOne({ method: 'POST', url: '/api/atividades/a1/comentarios' });
    expect(comentario.request.body).toEqual({ texto: 'Bloqueada: Aguardando o cliente' });
    comentario.flush({});
    await esperar();
    http.expectOne('/api/atividades/a1/comentarios?size=100').flush(pagina([]));
    await esperar();
    http.expectOne('/api/atividades/a1/historico?size=100').flush(pagina([]));
    await feito;
    expect(tela.bloqueando()).toBe(false);
    expect(tela.atividade()?.status).toBe('BLOQUEADA');
  });

  it('comenta e recarrega a conversa', async () => {
    const { tela } = await abrir();
    tela.comentario.setValue('Protocolado.');
    const feito = tela.enviarComentario();
    const pedido = http.expectOne({ method: 'POST', url: '/api/atividades/a1/comentarios' });
    expect(pedido.request.body).toEqual({ texto: 'Protocolado.' });
    pedido.flush({});
    await esperar();
    http.expectOne('/api/atividades/a1/comentarios?size=100').flush(pagina([]));
    await feito;
    expect(tela.comentario.value).toBe('');
  });

  it('sem ser o responsável nem ter ATIVIDADE_EDITAR, não há ações de status', async () => {
    const { texto } = await abrir(atividade({ responsavelId: 'u2' }));
    expect(texto()).not.toContain('Concluir');
  });

  it('404 mostra que a atividade não existe', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DetalheDaAtividade);
    fixture.componentRef.setInput('id', 'x');
    fixture.detectChanges();
    http
      .expectOne('/api/atividades/x')
      .flush({ status: 404 }, { status: 404, statusText: 'Not Found' });
    await esperar();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Esta atividade não existe');
  });
});
