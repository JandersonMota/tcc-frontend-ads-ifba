import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Delegar, corpoDaDelegacao } from './delegar';

const esperar = () => new Promise((r) => setTimeout(r));
const equipes = [
  {
    id: 'e1',
    nome: 'Trabalhista',
    membros: [
      { id: 'u2', nome: 'Lucas', ativo: true },
      { id: 'u3', nome: 'Bia', ativo: false },
    ],
  },
  { id: 'e2', nome: 'Vazia', membros: [{ id: 'u3', nome: 'Bia', ativo: false }] },
];

describe('corpoDaDelegacao', () => {
  it('traduz as três escolhas nas combinações da API', () => {
    expect(corpoDaDelegacao('pessoa', 'u2', 'e1', 'u9')).toEqual({ responsavelId: 'u2' });
    expect(corpoDaDelegacao('equipe', null, 'e1', null)).toEqual({ equipeId: 'e1' });
    expect(corpoDaDelegacao('equipe', null, 'e1', 'u2')).toEqual({
      equipeId: 'e1',
      responsavelId: 'u2',
    });
    expect(corpoDaDelegacao('pessoa', null, null, null)).toBeNull();
    expect(corpoDaDelegacao('equipe', 'u2', null, null)).toBeNull();
  });
});

describe('Delegar', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let fechar: ReturnType<typeof vi.fn>;

  async function abrir(usuarios: 'ok' | 'proibido' = 'ok') {
    fechar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close: fechar } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            id: 'a1',
            titulo: 'Protocolar contestação',
            responsavelId: 'u1',
            equipeId: 'e1',
          } as AtividadeResponse,
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ id: 'u1', nome: 'Rafael', permissoes: [] } as never);
    const fixture = TestBed.createComponent(Delegar);
    fixture.detectChanges();
    http.expectOne('/api/equipes').flush(equipes);
    const pedido = http.expectOne('/api/usuarios?size=200');
    if (usuarios === 'ok')
      pedido.flush({
        content: [
          { id: 'u2', nome: 'Lucas', ativo: true },
          { id: 'u1', nome: 'Rafael', ativo: true },
          { id: 'u4', nome: 'Saiu', ativo: false },
        ],
        page: {},
      });
    else pedido.flush({ status: 403 }, { status: 403, statusText: 'Forbidden' });
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('para uma pessoa: avisa a saída da equipe, delega e diz que saiu de Minhas', async () => {
    const { tela, texto } = await abrir();
    expect(tela.pessoas().map((p) => p.nome)).toEqual(['Lucas', 'Rafael']);
    tela.pessoa.set('u2');
    expect(texto()).toContain('a atividade sai da fila da equipe Trabalhista');
    expect(texto()).toContain('Lucas será notificado.');

    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/atividades/a1/delegar' });
    expect(pedido.request.body).toEqual({ responsavelId: 'u2' });
    pedido.flush({ id: 'a1', responsavelId: 'u2' });
    await feito;
    expect(fechar).toHaveBeenCalledWith({
      atividade: { id: 'a1', responsavelId: 'u2' },
      mensagem: 'Atividade delegada para Lucas. Ela saiu de Minhas.',
    });
  });

  it('para a fila de uma equipe', async () => {
    const { tela, texto } = await abrir();
    tela.modo.set('equipe');
    tela.equipe.set('e1');
    expect(texto()).toContain('fica na fila da equipe Trabalhista até um membro assumi-la');
    // A equipe sem membro ativo aparece desabilitada (a API exige um).
    expect(tela.equipes().map((e) => tela.ativos(e).length)).toEqual([1, 0]);

    const feito = tela.enviar();
    const pedido = http.expectOne('/api/atividades/a1/delegar');
    expect(pedido.request.body).toEqual({ equipeId: 'e1' });
    pedido.flush({ id: 'a1', responsavelId: null });
    await feito;
    expect(fechar.mock.calls[0][0].mensagem).toBe(
      'Atividade na fila da equipe Trabalhista. Ela saiu de Minhas.',
    );
  });

  it('sem acesso aos usuários, oferece os membros ativos das equipes', async () => {
    const { tela } = await abrir('proibido');
    expect(tela.pessoas()).toEqual([{ id: 'u2', nome: 'Lucas' }]);
  });

  it('o erro da API fica no diálogo, que continua aberto', async () => {
    const { tela, texto } = await abrir();
    tela.pessoa.set('u2');
    const feito = tela.enviar();
    http
      .expectOne('/api/atividades/a1/delegar')
      .flush(
        { status: 422, detail: 'Atividade concluída não é delegada.' },
        { status: 422, statusText: 'Unprocessable' },
      );
    await feito;
    expect(texto()).toContain('Atividade concluída não é delegada.');
    expect(fechar).not.toHaveBeenCalled();
  });
});
