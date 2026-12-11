import { Pipe, PipeTransform } from '@angular/core';

/** CPF (11 dígitos) ou CNPJ (14, inclusive alfanumérico) com pontuação; outro formato sai como veio. */
export function formatarDocumento(valor: string): string {
  const d = valor.replace(/[.\-/\s]/g, '').toUpperCase();
  if (/^\d{11}$/.test(d)) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (/^[0-9A-Z]{12}\d{2}$/.test(d))
    return d.replace(/(.{2})(.{3})(.{3})(.{4})(.{2})/, '$1.$2.$3/$4-$5');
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

/** 20 dígitos → "0001234-91.2026.8.05.0001"; outro formato sai como veio. */
export function formatarCnj(valor: string): string {
  const d = valor.replace(/\D/g, '');
  return d.length === 20
    ? d.replace(/(\d{7})(\d{2})(\d{4})(\d)(\d{2})(\d{4})/, '$1-$2.$3.$4.$5.$6')
    : valor;
}

function diaUtc(data: string): number {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Data relativa a hoje (de preferência a do servidor), como as pessoas falam: "vence amanhã", "venceu há 3 dias". */
export function quando(hoje: string, data: string): string {
  const dias = Math.round((diaUtc(data) - diaUtc(hoje)) / 86_400_000);
  if (dias < -1) return `venceu há ${-dias} dias`;
  if (dias === -1) return 'venceu ontem';
  if (dias === 0) return 'vence hoje';
  if (dias === 1) return 'vence amanhã';
  if (dias < 7) return `vence em ${dias} dias`;
  const [, m, d] = data.split('-');
  return `vence em ${d}/${m}`;
}

/** "aaaa-mm-dd" + n dias, sem fuso. */
export function somarDias(dia: string, dias: number): string {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** "50.000,00", "R$ 50000" ou "50000.5" → número; null se não for um valor em reais. */
export function lerValor(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '');
  if (!t) return null;
  // Com vírgula, ela é o decimal e os pontos são milhar; sem vírgula, o ponto só é decimal se tiver até 2 casas.
  t = t.includes(',')
    ? t.replace(/\./g, '').replace(',', '.')
    : /^\d+\.\d{1,2}$/.test(t)
      ? t
      : t.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}

/** 1234.5 → "R$ 1.234,50". */
export const moeda = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
