import { cnjValido, cnpjValido, cpfValido, semPontuacao } from './validadores';

describe('validadores', () => {
  it('confere os dígitos do CPF', () => {
    expect(cpfValido('52998224725')).toBe(true);
    expect(cpfValido('52998224724')).toBe(false);
    expect(cpfValido('11111111111')).toBe(false);
    expect(cpfValido('5299822472')).toBe(false);
  });

  it('confere os dígitos do CNPJ, inclusive o alfanumérico', () => {
    expect(cnpjValido('11222333000181')).toBe(true);
    expect(cnpjValido('11222333000182')).toBe(false);
    expect(cnpjValido(semPontuacao('12.abc.345/01de-35'))).toBe(true);
    expect(cnpjValido('00000000000000')).toBe(false);
  });

  it('confere o dígito verificador do número CNJ (módulo 97)', () => {
    expect(cnjValido('0001234-91.2026.8.05.0001')).toBe(true);
    expect(cnjValido('00012349120268050001')).toBe(true);
    expect(cnjValido('0001234-90.2026.8.05.0001')).toBe(false);
    expect(cnjValido('0001234-91.2026.8.05')).toBe(false);
  });
});
