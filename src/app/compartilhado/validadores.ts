import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// Mesmas regras do backend (CpfCnpj.java, Cliente.java, Endereco.java), para avisar antes do envio.

/** Sem pontuação e em maiúsculas, como o backend grava. */
export function semPontuacao(texto: string): string {
  return texto.replace(/[.\-/\s]/g, '').toUpperCase();
}

export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(.)\1+$/.test(cpf)) return false;
  return digito(cpf, 9, (i) => 10 - i) === cpf[9] && digito(cpf, 10, (i) => 11 - i) === cpf[10];
}

/** CNPJ numérico ou alfanumérico (IN RFB 2.229/2024): cada caractere vale o código ASCII − 48. */
export function cnpjValido(cnpj: string): boolean {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) return false;
  const peso = (tamanho: number) => (i: number) => ((tamanho - 1 - i) % 8) + 2;
  return digito(cnpj, 12, peso(12)) === cnpj[12] && digito(cnpj, 13, peso(13)) === cnpj[13];
}

function digito(texto: string, tamanho: number, peso: (i: number) => number): string {
  let soma = 0;
  for (let i = 0; i < tamanho; i++) soma += (texto.charCodeAt(i) - 48) * peso(i);
  const resto = soma % 11;
  return String(resto < 2 ? 0 : 11 - resto);
}

/** CPF para PF, CNPJ para PJ; o tipo é lido na hora, porque muda no mesmo formulário. */
export function documentoValidator(tipo: () => 'PF' | 'PJ'): ValidatorFn {
  return (controle: AbstractControl): ValidationErrors | null => {
    const valor = semPontuacao(controle.value ?? '');
    if (!valor) return null;
    const valido = tipo() === 'PF' ? cpfValido(valor) : cnpjValido(valor);
    return valido ? null : { documento: true };
  };
}

/** Com DDD, de 10 a 13 dígitos (com ou sem o 55). */
export const telefoneValidator: ValidatorFn = (controle) => {
  const digitos = String(controle.value ?? '').replace(/[\s().+-]/g, '');
  return !digitos || /^\d{10,13}$/.test(digitos) ? null : { telefone: true };
};

export const cepValidator: ValidatorFn = (controle) => {
  const digitos = String(controle.value ?? '').replace(/[.\-\s]/g, '');
  return !digitos || /^\d{8}$/.test(digitos) ? null : { cep: true };
};

/** Número CNJ (Res. CNJ 65/2008): NNNNNNN-DD.AAAA.J.TR.OOOO, com DD = 98 − (número sem DD + "00") mod 97. */
export function cnjValido(numero: string): boolean {
  const d = numero.replace(/\D/g, '');
  if (d.length !== 20) return false;
  return 98n - (BigInt(d.slice(0, 7) + d.slice(9) + '00') % 97n) === BigInt(d.slice(7, 9));
}

export const cnjValidator: ValidatorFn = (controle) => {
  const valor = String(controle.value ?? '').trim();
  return !valor || cnjValido(valor) ? null : { cnj: true };
};
