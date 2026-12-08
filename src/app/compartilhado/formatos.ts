import { Pipe, PipeTransform } from '@angular/core';

/** CPF (11 dígitos) ou CNPJ (14) com pontuação; outro formato sai como veio. */
export function formatarDocumento(valor: string): string {
  const d = valor.replace(/\D/g, '');
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return valor;
}

/** Telefone como a API guarda (10 a 13 dígitos, com ou sem o 55) → "(71) 99999-8888". */
export function formatarTelefone(valor: string): string {
  let d = valor.replace(/\D/g, '');
  const ddi = d.length > 11 && d.startsWith('55') ? '+55 ' : '';
  if (ddi) d = d.slice(2);
  if (d.length === 10) return ddi + d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  if (d.length === 11) return ddi + d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  return valor;
}

@Pipe({ name: 'documento' })
export class DocumentoPipe implements PipeTransform {
  transform = formatarDocumento;
}

@Pipe({ name: 'telefone' })
export class TelefonePipe implements PipeTransform {
  transform = formatarTelefone;
}
