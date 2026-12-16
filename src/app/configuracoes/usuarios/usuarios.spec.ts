import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { FichaDoUsuario } from './ficha-do-usuario';
import { gerarSenha } from './grupos';
import { NovoUsuario } from './novo-usuario';
import { Usuarios } from './usuarios';

const esperar = () => new Promise((r) => setTimeout(r));
const usuario = (id: string, extra = {}) => ({
  id,
  nome: `Pessoa ${id}`,
  email: `${id}@x.br`,
  grupoId: 'g-adv',
  proprietario: false,
  ativo: true,
  ...extra,
});
const grupos = [
  { id: 'g-prop', nome: 'Proprietário', padrao: true },
  { id: 'g-adv', nome: 'Advogado', padrao: true },
  { id: 'g-est', nome: 'Estagiário', padrao: true },
];

describe('Usuários', () => {
  let http: HttpTestingController;
  let dialog: { open: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    dialog = { open: vi.fn(() => ({ afterClosed: () => of('g-est') })) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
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
      proprietario: true,
      permissoes: [
        'USUARIO_VISUALIZAR',
        'USUARIO_CRIAR',
        'USUARIO_EDITAR',
        'USUARIO_GRUPO_TROCAR',
        'USUARIO_DESATIVAR',
        'USUARIO_PERMISSOES_CONFIGURAR',
      ],
    });
  });

  it('gera senhas de 12 caracteres', () => {
    expect(gerarSenha()).toMatch(/^[A-Za-z2-9]{12}$/);
  });

  it('lista com grupo e situação, e explica o limite atingido', async () => {
    const tela = TestBed.createComponent(Usuarios);
    await esperar();
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios'))
      .flush({
        content: [
          usuario('u0', { proprietario: true, grupoId: 'g-prop' }),
          usuario('u1'),
          usuario('u2', { ativo: false }),
        ],
        page: { totalElements: 3, number: 0, size: 100, totalPages: 1 },
      });
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    http
      .expectOne((r) => r.url.endsWith('/api/escritorio'))
      .flush({ limites: { usuariosAtivos: 2 } });
    await esperar();
    tela.detectChanges();

    const texto = tela.nativeElement.textContent as string;
    expect(texto).toMatch(/Pessoa u0\s?Proprietário/);
    expect(texto).toMatch(/Pessoa u1\s?u1@x.br\s?Advogado/);
    expect(texto).toContain('Desativado');
    expect(texto).toContain('desative um dos atuais');
    expect(tela.nativeElement.querySelector('a[href="/configuracoes/usuarios/novo"]')).toBeNull();
  });

  it('cadastra com grupo, sem oferecer o Proprietário, e mostra o que o grupo permite', async () => {
    const tela = TestBed.createComponent(NovoUsuario);
    tela.detectChanges();
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    http
      .expectOne((r) => r.url.endsWith('/api/grupos/g-adv'))
      .flush({ ...grupos[1], permissoes: [] });
    http
      .expectOne((r) => r.url.endsWith('/api/grupos/g-est'))
      .flush({ ...grupos[2], permissoes: ['CLIENTE_VISUALIZAR'] });
    await esperar();

    const c = tela.componentInstance;
    expect(c.grupos().map((g) => g.nome)).toEqual(['Advogado', 'Estagiário']);
    c.form.setValue({
      nome: ' Lucas ',
      email: 'lucas@x.br',
      senha: 'segredo123',
      grupoId: 'g-est',
    });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Clientes: ver');

    void c.salvar();
    const pedido = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/api/usuarios'));
    expect(pedido.request.body).toEqual({
      nome: 'Lucas',
      email: 'lucas@x.br',
      senha: 'segredo123',
      grupoId: 'g-est',
    });
    pedido.flush(
      { status: 409, type: '/problemas/email-ja-cadastrado' },
      { status: 409, statusText: 'Conflict' },
    );
    await esperar();
    expect(c.form.controls.email.getError('servidor')).toBe('Este e-mail já está cadastrado.');
  });

  it('troca o grupo pelo diálogo e desativa com Desfazer', async () => {
    const tela = TestBed.createComponent(FichaDoUsuario);
    tela.componentRef.setInput('id', 'u1');
    tela.detectChanges();
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/usuarios/u1')).flush(usuario('u1'));
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    for (const g of grupos)
      http.expectOne((r) => r.url.endsWith(`/api/grupos/${g.id}`)).flush({ ...g, permissoes: [] });
    await esperar();

    const c = tela.componentInstance;
    expect(c.podeConfigurarPermissoes()).toBe(true);
    void c.trocarGrupo();
    await esperar();
    const dados = dialog.open.mock.calls[0][1].data;
    expect(dados.grupos.map((g: { id: string }) => g.id)).toEqual(['g-adv', 'g-est']);
    const troca = http.expectOne((r) => r.url.endsWith('/api/usuarios/u1/grupo'));
    expect(troca.request.body).toEqual({ grupoId: 'g-est' });
    troca.flush(usuario('u1', { grupoId: 'g-est' }));
    await esperar();
    expect(c.grupo()?.nome).toBe('Estagiário');

    void c.desativar();
    http.expectOne((r) => r.url.endsWith('/api/usuarios/u1/desativar')).flush('');
    await esperar();
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios/u1'))
      .flush(usuario('u1', { ativo: false }));
    await esperar();
    expect(c.usuario()?.ativo).toBe(false);
    http.verify();
  });

  it('não oferece trocar grupo nem desativar o proprietário', async () => {
    const tela = TestBed.createComponent(FichaDoUsuario);
    tela.componentRef.setInput('id', 'u0');
    tela.detectChanges();
    await esperar();
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios/u0'))
      .flush(usuario('u0', { proprietario: true, grupoId: 'g-prop' }));
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    tela.detectChanges();
    const texto = tela.nativeElement.textContent as string;
    expect(texto).not.toContain('Trocar grupo');
    expect(texto).not.toContain('Desativar');
  });

  it('não oferece trocar o próprio grupo, se desativar nem mexer nas próprias permissões', async () => {
    const sessao = TestBed.inject(Sessao);
    sessao.perfil.set({ ...sessao.perfil()!, id: 'u1', proprietario: false });
    const tela = TestBed.createComponent(FichaDoUsuario);
    tela.componentRef.setInput('id', 'u1');
    tela.detectChanges();
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/usuarios/u1')).flush(usuario('u1'));
    http.expectOne((r) => r.url.endsWith('/api/grupos')).flush(grupos);
    await esperar();
    tela.detectChanges();
    expect(tela.componentInstance.podeTrocarGrupo()).toBe(false);
    expect(tela.componentInstance.podeDesativar()).toBe(false);
    expect(tela.componentInstance.podeConfigurarPermissoes()).toBe(false);
    const texto = tela.nativeElement.textContent as string;
    expect(texto).not.toContain('Trocar grupo');
    expect(texto).not.toContain('Desativar');
  });
});
