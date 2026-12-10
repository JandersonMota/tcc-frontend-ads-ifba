import { GrupoResponse } from '../../api/models/grupo-response';

/** O grupo Proprietário é reservado ao dono: ninguém mais entra nele (HU10). */
export const ehDoProprietario = (g: GrupoResponse) => g.padrao && g.nome === 'Proprietário';

/** Senha inicial aleatória de 12 caracteres, sem os que se confundem (0/O, 1/l/I). */
export function gerarSenha(): string {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(
    crypto.getRandomValues(new Uint32Array(12)),
    (n) => letras[n % letras.length],
  ).join('');
}
