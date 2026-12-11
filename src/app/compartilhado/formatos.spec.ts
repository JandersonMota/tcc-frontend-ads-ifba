import { formatarDocumento, formatarTelefone } from './formatos';

describe('formatos', () => {
  it('pontua CPF e CNPJ e deixa o resto como veio', () => {
    expect(formatarDocumento('52998224725')).toBe('529.982.247-25');
    expect(formatarDocumento('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatarDocumento('12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(formatarDocumento('123')).toBe('123');
  });

  it('formata telefone fixo, celular e com o 55', () => {
    expect(formatarTelefone('7133334444')).toBe('(71) 3333-4444');
    expect(formatarTelefone('71999998888')).toBe('(71) 99999-8888');
    expect(formatarTelefone('5571999998888')).toBe('+55 (71) 99999-8888');
    expect(formatarTelefone('999')).toBe('999');
  });
});
