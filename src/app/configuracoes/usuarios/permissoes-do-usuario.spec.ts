import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AREAS } from '../../compartilhado/permissoes';
import { Sessao } from '../../nucleo/sessao/sessao';
import { PermissoesDoUsuario, excecoes, origem } from './permissoes-do-usuario';

const esperar = () => new Promise((r) => setTimeout(r));
const catalogo = AREAS.flatMap(([, acoes]) => acoes.map(([c]) => c));

/** Abre a aba para u1 com quem configura tendo `permissoes`. */
async function abrir(permissoes: string[], resposta: object) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.inject(Sessao).perfil.set({
    id: 'u0',
    nome: 'Lucas',
    email: 'l@x.br',
    escritorioId: 'e1',
    proprietario: false,
    permissoes,
  } as never);
  const http = TestBed.inject(HttpTestingController);
  const tela = TestBed.createComponent(PermissoesDoUsuario);
  tela.componentRef.setInput('usuarioId', 'u1');
  tela.detectChanges();
  http.expectOne((r) => r.url.endsWith('/api/usuarios/u1/permissoes')).flush(resposta);
  await esperar();
  tela.detectChanges();
  return { http, tela };
}
const rotulosDe = (el: HTMLElement) =>
  [...el.querySelectorAll('input[type="checkbox"]')].map((i) => i.getAttribute('aria-label'));

describe('regras das permissões individuais', () => {
  it('calcula a origem de cada permissão', () => {
    const grupo = ['CLIENTE_VISUALIZAR'];
    expect(origem(grupo, 'CLIENTE_VISUALIZAR', true)).toBe('grupo');
    expect(origem(grupo, 'CLIENTE_VISUALIZAR', false)).toBe('revogada');
    expect(origem(grupo, 'CLIENTE_CRIAR', true)).toBe('concedida');
    expect(origem(grupo, 'CLIENTE_CRIAR', false)).toBeNull();
  });

  it('transforma o que deve valer em concedidas e revogadas', () => {
    expect(
      excecoes(
        ['CLIENTE_VISUALIZAR', 'CLIENTE_EDITAR'],
        new Set(['CLIENTE_VISUALIZAR', 'PROCESSO_CRIAR']),
      ),
    ).toEqual({ concedidas: ['PROCESSO_CRIAR'], revogadas: ['CLIENTE_EDITAR'] });
  });
});

describe('PermissoesDoUsuario', () => {
  it('marca as exceções, conta as alterações e salva', async () => {
    const { http, tela } = await abrir(catalogo, {
      usuarioId: 'u1',
      grupoId: 'g1',
      doGrupo: ['CLIENTE_VISUALIZAR', 'CLIENTE_EXCLUIR'],
      concedidas: ['FINANCEIRO_VISUALIZAR'],
      revogadas: ['CLIENTE_EXCLUIR'],
      efetivas: ['CLIENTE_VISUALIZAR', 'FINANCEIRO_VISUALIZAR'],
    });
    const rotulos = rotulosDe(tela.nativeElement);
    expect(rotulos).toContain('Clientes: excluir (revogada)');
    expect(rotulos).toContain('Financeiro: ver (concedida)');
    expect(rotulos).toContain('Clientes: ver (do grupo)');

    const c = tela.componentInstance;
    c.marcar('CLIENTE_EXCLUIR', true);
    c.marcar('PROCESSO_VISUALIZAR', true);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('2 alterações não salvas');

    void c.salvar();
    const pedido = http.expectOne((r) => r.method === 'PUT');
    expect(pedido.request.body).toEqual({
      concedidas: ['FINANCEIRO_VISUALIZAR', 'PROCESSO_VISUALIZAR'],
      revogadas: [],
    });
    pedido.flush({
      usuarioId: 'u1',
      grupoId: 'g1',
      doGrupo: ['CLIENTE_VISUALIZAR', 'CLIENTE_EXCLUIR'],
      concedidas: ['FINANCEIRO_VISUALIZAR', 'PROCESSO_VISUALIZAR'],
      revogadas: [],
      efetivas: [
        'CLIENTE_VISUALIZAR',
        'CLIENTE_EXCLUIR',
        'FINANCEIRO_VISUALIZAR',
        'PROCESSO_VISUALIZAR',
      ],
    });
    await esperar();
    expect(c.alteracoes()).toBe(0);
  });
  it('mostra só o que quem configura tem, sem sinal do resto', async () => {
    const { http, tela } = await abrir(['USUARIO_PERMISSOES_CONFIGURAR', 'CLIENTE_VISUALIZAR'], {
      usuarioId: 'u1',
      grupoId: 'g1',
      doGrupo: ['CLIENTE_VISUALIZAR', 'CLIENTE_EXCLUIR', 'PROCESSO_VISUALIZAR'],
      concedidas: [],
      revogadas: [],
      efetivas: ['CLIENTE_VISUALIZAR', 'CLIENTE_EXCLUIR', 'PROCESSO_VISUALIZAR'],
    });
    expect(rotulosDe(tela.nativeElement)).toEqual([
      'Clientes: ver (do grupo)',
      'Usuários: configurar grupos e permissões',
    ]);
    const texto = tela.nativeElement.textContent;
    expect(texto).not.toContain('Processos');
    expect(texto).not.toContain('excluir');

    // O que fica oculto não muda ao salvar.
    tela.componentInstance.marcar('CLIENTE_VISUALIZAR', false);
    void tela.componentInstance.salvar();
    expect(http.expectOne((r) => r.method === 'PUT').request.body).toEqual({
      concedidas: [],
      revogadas: ['CLIENTE_VISUALIZAR'],
    });
  });
});
