import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Grupos } from './grupos';
import { MATRIZ, marcar } from './matriz';

const esperar = () => new Promise((r) => setTimeout(r));
const grupos = [
  { id: 'g-prop', nome: 'Proprietário', padrao: true },
  { id: 'g-ger', nome: 'Gerente', padrao: true },
];
const clientes = MATRIZ[0];

describe('matriz de permissões', () => {
  it('cobre cada permissão do backend uma vez', () => {
    const codigos = MATRIZ.flatMap((l) => [
      l.ver,
      l.criar,
      l.editar,
      l.excluir,
      ...l.outras.map(([c]) => c),
    ]).filter(Boolean);
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(codigos.length).toBe(30);
    expect(MATRIZ.find((l) => l.recurso === 'Equipes')?.outras).toEqual([
      ['EQUIPE_MEMBROS_DEFINIR', 'Definir os membros'],
    ]);
    expect(MATRIZ.find((l) => l.recurso === 'Usuários')?.outras).toEqual([
      ['USUARIO_GRUPO_TROCAR', 'Trocar o grupo'],
      ['USUARIO_DESATIVAR', 'Desativar'],
      ['USUARIO_PERMISSOES_CONFIGURAR', 'Grupos e permissões'],
    ]);
  });

  it('marca o Ver junto e desmarca a linha ao tirar o Ver', () => {
    let s = marcar(new Set(), clientes, 'CLIENTE_EXCLUIR', true);
    expect([...s].sort()).toEqual(['CLIENTE_EXCLUIR', 'CLIENTE_VISUALIZAR']);
    s = marcar(new Set([...s, 'PROCESSO_VISUALIZAR']), clientes, 'CLIENTE_VISUALIZAR', false);
    expect([...s]).toEqual(['PROCESSO_VISUALIZAR']);
  });
});

describe('Grupos', () => {
  let http: HttpTestingController;
  let dialog: { open: ReturnType<typeof vi.fn> };

  /** O proprietário recebe o catálogo inteiro no perfil. */
  const catalogo = MATRIZ.flatMap((l) => [
    l.ver,
    l.criar,
    l.editar,
    l.excluir,
    ...l.outras.map(([c]) => c),
  ]).filter((c): c is string => !!c);

  function preparar(
    proprietario: boolean,
    permissoes = proprietario ? catalogo : ['USUARIO_GRUPO_TROCAR'],
  ) {
    dialog = { open: vi.fn(() => ({ afterClosed: () => of('confirmar') })) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialog, useValue: dialog },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u0',
      nome: 'Helena',
      email: 'h@x.br',
      escritorioId: 'e1',
      proprietario,
      permissoes,
    });
  }

  it('abre o 1º grupo editável, conta os afetados e salva o conjunto inteiro', async () => {
    preparar(true);
    const tela = TestBed.createComponent(Grupos);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios'))
      .flush({
        content: [
          { id: 'u1', grupoId: 'g-ger', ativo: true },
          { id: 'u2', grupoId: 'g-ger', ativo: true },
          { id: 'u3', grupoId: 'g-ger', ativo: false },
        ],
        page: { totalElements: 3, number: 0, size: 100, totalPages: 1 },
      });
    http
      .expectOne((r) => r.url.endsWith('/api/grupos/g-ger'))
      .flush({ ...grupos[1], permissoes: ['CLIENTE_VISUALIZAR'] });
    await esperar();

    const c = tela.componentInstance;
    c.alternar(MATRIZ[1], 'PROCESSO_CRIAR', true);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toMatch(/2 alterações não salvas · Afeta\s+2 usuários/);
    expect(tela.nativeElement.querySelector('[aria-label="Processos: criar"]')).not.toBeNull();

    void c.salvar();
    const pedido = http.expectOne((r) => r.url.endsWith('/api/grupos/g-ger/permissoes'));
    expect([...pedido.request.body.permissoes].sort()).toEqual([
      'CLIENTE_VISUALIZAR',
      'PROCESSO_CRIAR',
      'PROCESSO_VISUALIZAR',
    ]);
    pedido.flush({ ...grupos[1], permissoes: pedido.request.body.permissoes });
    await esperar();
    expect(c.alteracoes()).toBe(0);

    // Trocar para o Proprietário: somente leitura, sem renomear nem excluir.
    await Promise.all([
      c.escolher('g-prop'),
      esperar().then(() =>
        http
          .expectOne((r) => r.url.endsWith('/api/grupos/g-prop'))
          .flush({ ...grupos[0], permissoes: [] }),
      ),
    ]);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('não pode ser alterado');
    expect(tela.nativeElement.textContent).not.toContain('Renomear');
    http.verify();
  });

  it('não exclui grupo com usuários', async () => {
    preparar(true);
    const tela = TestBed.createComponent(Grupos);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios'))
      .flush({
        content: [{ id: 'u1', grupoId: 'g-ger', ativo: true }],
        page: { totalElements: 1, number: 0, size: 100, totalPages: 1 },
      });
    http
      .expectOne((r) => r.url.endsWith('/api/grupos/g-ger'))
      .flush({ ...grupos[1], permissoes: [] });
    await esperar();

    await tela.componentInstance.excluir();
    expect(dialog.open).not.toHaveBeenCalled();
    http.expectNone((r) => r.method === 'DELETE');
  });

  it('quem não é proprietário vê só os nomes', async () => {
    preparar(false);
    const tela = TestBed.createComponent(Grupos);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Gerente');
    expect(tela.nativeElement.textContent).not.toContain('permissão');
    expect(tela.nativeElement.querySelector('table')).toBeNull();
    http.verify();
  });

  it('quem tem Grupos e permissões configura e só vê o que tem', async () => {
    preparar(false, ['USUARIO_PERMISSOES_CONFIGURAR', 'CLIENTE_VISUALIZAR']);
    const tela = TestBed.createComponent(Grupos);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/usuarios')).flush({ content: [] });
    http
      .expectOne((r) => r.url.endsWith('/api/grupos/g-ger'))
      .flush({ ...grupos[1], permissoes: [] });
    await esperar();
    tela.detectChanges();

    const caixa = (rotulo: string) =>
      tela.nativeElement.querySelector(`input[aria-label="${rotulo}"]`) as HTMLInputElement;
    expect(tela.nativeElement.textContent).toContain('Novo grupo');
    expect(caixa('Clientes: ver').disabled).toBe(false);
    expect(caixa('Clientes: criar')).toBeNull();
    expect(caixa('Usuários: grupos e permissões').disabled).toBe(false);
    expect(tela.nativeElement.textContent).not.toContain('Processos');
    expect(tela.nativeElement.textContent).not.toContain('bloquead');
    const cabecalhos = [...tela.nativeElement.querySelectorAll('thead th')].map((th) =>
      (th as HTMLElement).textContent?.trim(),
    );
    expect(cabecalhos).toEqual(['Recurso', 'Ver', 'Outras']);
    http.verify();
  });
});
