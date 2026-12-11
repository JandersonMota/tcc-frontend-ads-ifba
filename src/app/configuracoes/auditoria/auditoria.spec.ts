import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Auditoria } from './auditoria';
import { acao, diferencas, identificacao, legivel } from './textos';

const esperar = () => new Promise((r) => setTimeout(r));

describe('textos da auditoria', () => {
  const nomes = new Map([['u1', 'Rafael']]);

  it('mostra só os campos que mudaram, sem JSON cru', () => {
    expect(
      diferencas(
        { nome: 'Ana', ativo: true, endereco: { uf: 'BA' }, responsavelId: 'u0' },
        { nome: 'Ana', ativo: false, endereco: { uf: 'SE' }, responsavelId: 'u1' },
        nomes,
      ),
    ).toEqual([
      { campo: 'Ativo', antes: 'Sim', depois: 'Não' },
      { campo: 'Endereço', antes: 'Uf: BA', depois: 'Uf: SE' },
      { campo: 'Responsável', antes: 'u0', depois: 'Rafael' },
    ]);
    expect(diferencas(null, { dataVencimento: '2026-12-05' }, nomes)).toEqual([
      { campo: 'Data vencimento', antes: '—', depois: '05/12/2026' },
    ]);
  });

  it('identifica o registro e descreve a ação', () => {
    expect(identificacao(null, { numeroCnj: '0001234-91.2026.8.05.0001' })).toBe(
      '0001234-91.2026.8.05.0001',
    );
    expect(identificacao({ nome: 'Ana' }, { email: 'a@x.br' })).toBe('Ana');
    expect(acao('PROCESSO_ALTERADO')).toBe('editou o processo');
    expect(acao('ALGO_NOVO')).toBe('algo novo');
    expect(legivel([], nomes)).toBe('—');
  });
});

describe('Auditoria', () => {
  it('abre filtrada pela ficha e escreve a frase com o nome de quem fez', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u0',
      nome: 'Helena',
      email: 'h@x.br',
      escritorioId: 'x',
      proprietario: true,
      permissoes: ['AUDITORIA_VISUALIZAR', 'USUARIO_VISUALIZAR'],
    });
    const tela = TestBed.createComponent(Auditoria);
    tela.componentRef.setInput('entidade', 'PROCESSO');
    tela.componentRef.setInput('entidadeId', 'p1');
    tela.detectChanges();
    await esperar();
    const pedido = http.expectOne((r) => r.url.endsWith('/api/auditoria'));
    expect(pedido.request.params.get('entidade')).toBe('PROCESSO');
    expect(pedido.request.params.get('entidadeId')).toBe('p1');
    pedido.flush({
      content: [
        {
          id: 'a1',
          acao: 'PROCESSO_ALTERADO',
          entidade: 'PROCESSO',
          entidadeId: 'p1',
          usuarioId: 'u1',
          ocorridoEm: '2026-12-05T17:32:00Z',
          antes: { numeroCnj: '0001234-91', vara: '1ª' },
          depois: { numeroCnj: '0001234-91', vara: '2ª' },
        },
      ],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });
    http
      .expectOne((r) => r.url.endsWith('/api/usuarios'))
      .flush({ content: [{ id: 'u1', nome: 'Rafael' }], page: { totalElements: 1 } });
    await esperar();
    tela.detectChanges();
    const texto = tela.nativeElement.textContent as string;
    expect(texto).toMatch(/Rafael\s?editou o processo\s?0001234-91/);
    expect(texto).toContain('Mostrando só o histórico de um registro.');
    const celulas = [...tela.nativeElement.querySelectorAll('.diff tbody tr > *')].map((c) =>
      (c as HTMLElement).textContent?.trim(),
    );
    expect(celulas).toEqual(['Vara', '1ª', '2ª']);
    expect(tela.nativeElement.querySelector('a[href="/processos/p1"]')).not.toBeNull();
  });
});
