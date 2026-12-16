import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { PerfilResponse } from '../../api/models/perfil-response';
import { Sessao } from './sessao';

/** Proprietário do escritório: não é uma permissão, é o `proprietario` do perfil. */
export const PROPRIETARIO = 'PROPRIETARIO';

/**
 * O que cada seção exige para ser vista; as mesmas regras do menu da casca. A seção é o início
 * do caminho: "clientes" vale para /clientes/123/editar.
 */
const SECOES: [prefixo: string, permissao: string | string[]][] = [
  ['configuracoes/usuarios', 'USUARIO_VISUALIZAR'],
  ['configuracoes/grupos', ['USUARIO_GRUPO_TROCAR', 'USUARIO_PERMISSOES_CONFIGURAR']],
  ['configuracoes/equipes', 'ATIVIDADE_VISUALIZAR'],
  ['configuracoes/financeiro', 'FINANCEIRO_VISUALIZAR'],
  ['configuracoes/auditoria', 'AUDITORIA_VISUALIZAR'],
  ['configuracoes/dados', PROPRIETARIO],
  ['financeiro', 'FINANCEIRO_VISUALIZAR'],
  ['clientes', 'CLIENTE_VISUALIZAR'],
  ['processos', 'PROCESSO_VISUALIZAR'],
  ['agenda', 'PROCESSO_VISUALIZAR'],
  ['atividades', 'ATIVIDADE_VISUALIZAR'],
];

/** A permissão (ou uma das permissões) que o caminho exige, ou undefined se basta estar autenticado. */
export function exigida(caminho: string): string | string[] | undefined {
  const limpo = caminho.split(/[?#]/)[0].replace(/^\//, '');
  return SECOES.find(([p]) => limpo === p || limpo.startsWith(p + '/'))?.[1];
}

/** Com uma lista, basta uma delas. */
export const tem = (perfil: PerfilResponse, permissao: string | string[]): boolean =>
  Array.isArray(permissao)
    ? permissao.some((p) => tem(perfil, p))
    : permissao === PROPRIETARIO
      ? perfil.proprietario
      : perfil.permissoes.includes(permissao);

/**
 * Seção sem permissão de ver → /sem-acesso (T06, docs/ux-ui/04 §8). O backend continua sendo a
 * garantia: se o perfil não carregar, deixa passar e a tela trata o 403.
 */
export const permissaoGuard: CanActivateChildFn = async (_rota, estado) => {
  const permissao = exigida(estado.url);
  if (!permissao) return true;
  // inject() antes do await: depois dele não há mais contexto de injeção.
  const sessao = inject(Sessao);
  const semAcesso = inject(Router).createUrlTree(['/sem-acesso']);
  const perfil = await sessao.carregarPerfil().catch(() => undefined);
  return !perfil || tem(perfil, permissao) || semAcesso;
};
