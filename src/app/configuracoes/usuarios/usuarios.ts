import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { consultarEscritorio } from '../../api/fn/escritorio/consultar-escritorio';
import { listarGrupo } from '../../api/fn/grupos/listar-grupo';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { UsuarioResponse } from '../../api/models/usuario-response';
import { lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

/**
 * Usuários (T34, docs/ux-ui/05-telas/configuracoes.md §2): quem acessa o escritório.
 * shortcut: só a 1ª página de 100, sem busca; basta para o limite do plano Free.
 */
@Component({
  selector: 'app-usuarios',
  imports: [DicaDeAtalho, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
})
export class Usuarios {
  private readonly api = inject(Api);
  readonly sessao = inject(Sessao);

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly usuarios = signal<UsuarioResponse[]>([]);
  /** Nome do grupo por id; vazio sem USUARIO_CRIAR nem USUARIO_GRUPO_TROCAR (a API recusa a lista). */
  readonly grupos = signal(new Map<string, string>());
  readonly limite = signal<number | null>(null);
  readonly ativos = computed(() => this.usuarios().filter((u) => u.ativo).length);
  readonly noLimite = computed(() => this.limite() !== null && this.ativos() >= this.limite()!);

  constructor() {
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      await this.sessao.carregarPerfil();
      const [pagina, grupos, escritorio] = await Promise.all([
        this.api.invoke(listarUsuario, { size: 100, sort: ['nome,asc'] }),
        this.sessao.pode('USUARIO_CRIAR') || this.sessao.pode('USUARIO_GRUPO_TROCAR')
          ? this.api.invoke(listarGrupo).catch(() => [])
          : Promise.resolve([]),
        this.api.invoke(consultarEscritorio).catch(() => null),
      ]);
      this.usuarios.set(pagina.content);
      this.grupos.set(new Map(grupos.map((g) => [g.id, g.nome])));
      this.limite.set(escritorio?.limites.usuariosAtivos ?? null);
      this.estado.set('pronto');
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }
}
