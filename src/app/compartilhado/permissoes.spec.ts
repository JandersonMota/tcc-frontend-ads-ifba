import { mudancaDePermissoes, resumoDasPermissoes } from './permissoes';

describe('permissões em linguagem natural', () => {
  it('resume o que um grupo permite e o que fica sem acesso', () => {
    const resumo = resumoDasPermissoes(['CLIENTE_VISUALIZAR', 'ATIVIDADE_CRIAR']);
    expect(resumo).toContain('Clientes: ver');
    expect(resumo).toContain('Atividades: criar');
    expect(resumo).toMatch(/sem acesso a .*Financeiro/);
    expect(resumoDasPermissoes([])).toBe('Sem nenhuma permissão.');
  });

  it('diz o que a pessoa ganha e perde ao trocar de grupo', () => {
    expect(
      mudancaDePermissoes(
        ['PROCESSO_VISUALIZAR', 'FINANCEIRO_VISUALIZAR'],
        ['PROCESSO_VISUALIZAR', 'PROCESSO_CRIAR'],
      ),
    ).toEqual({ ganha: ['Processos: cadastrar'], perde: ['Financeiro: ver'] });
  });
});
