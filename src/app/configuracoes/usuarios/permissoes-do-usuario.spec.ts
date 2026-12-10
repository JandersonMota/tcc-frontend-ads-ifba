import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PermissoesDoUsuario, excecoes, origem } from './permissoes-do-usuario';

const esperar = () => new Promise((r) => setTimeout(r));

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
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const tela = TestBed.createComponent(PermissoesDoUsuario);
    tela.componentRef.setInput('usuarioId', 'u1');
    tela.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios/u1/permissoes'))
      .flush({
        usuarioId: 'u1',
        grupoId: 'g1',
        doGrupo: ['CLIENTE_VISUALIZAR', 'CLIENTE_EXCLUIR'],
        concedidas: ['FINANCEIRO_VISUALIZAR'],
        revogadas: ['CLIENTE_EXCLUIR'],
        efetivas: ['CLIENTE_VISUALIZAR', 'FINANCEIRO_VISUALIZAR'],
      });
    await esperar();
    tela.detectChanges();

    const rotulos = [...tela.nativeElement.querySelectorAll('input[type="checkbox"]')].map((i) =>
      (i as HTMLInputElement).getAttribute('aria-label'),
    );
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
});
