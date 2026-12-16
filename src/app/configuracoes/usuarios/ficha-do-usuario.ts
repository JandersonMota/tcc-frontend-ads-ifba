import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { detalhar } from '../../api/fn/grupos/detalhar';
import { listarGrupo } from '../../api/fn/grupos/listar-grupo';
import { buscarUsuario } from '../../api/fn/usuarios/buscar-usuario';
import { desativarUsuario } from '../../api/fn/usuarios/desativar-usuario';
import { reativarUsuario } from '../../api/fn/usuarios/reativar-usuario';
import { trocarGrupo } from '../../api/fn/usuarios/trocar-grupo';
import { GrupoResponse } from '../../api/models/grupo-response';
import { UsuarioResponse } from '../../api/models/usuario-response';
import { resumoDasPermissoes } from '../../compartilhado/permissoes';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { ehDoProprietario } from './grupos';
import { PermissoesDoUsuario } from './permissoes-do-usuario';
import { DadosTrocarGrupo, TrocarGrupo } from './trocar-grupo';
import { tituloComNome } from '../../nucleo/layout/titulo';

/** Ficha do usuário (T34, HU08, HU10, HU30): dados, grupo, situação e, para o proprietário, permissões. */
@Component({
  selector: 'app-ficha-do-usuario',
  imports: [
    NgTemplateOutlet,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    RouterLink,
    PermissoesDoUsuario,
  ],
  templateUrl: './ficha-do-usuario.html',
  styleUrl: './usuarios.scss',
})
export class FichaDoUsuario {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly id = input.required<string>();
  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'sem-permissao'>(
    'carregando',
  );
  readonly usuario = signal<UsuarioResponse | null>(null);
  private readonly titulo = tituloComNome(this.usuario, (u) => u.nome, 'Usuários');
  readonly grupos = signal<GrupoResponse[]>([]);
  /** Permissões por grupo; só o proprietário consegue ler. */
  readonly permissoes = signal(new Map<string, string[]>());
  readonly grupo = computed(() => this.grupos().find((g) => g.id === this.usuario()?.grupoId));
  readonly resumo = computed(() => {
    const p = this.permissoes().get(this.usuario()?.grupoId ?? '');
    return p ? resumoDasPermissoes(p) : null;
  });
  /** O proprietário não troca de grupo nem é desativado, e ninguém faz isso consigo mesmo (HU10). */
  private readonly outraPessoa = computed(
    () => !this.usuario()?.proprietario && this.usuario()?.id !== this.sessao.perfil()?.id,
  );
  readonly podeTrocarGrupo = computed(
    () => this.sessao.pode('USUARIO_GRUPO_TROCAR') && this.outraPessoa(),
  );
  readonly podeDesativar = computed(
    () => this.sessao.pode('USUARIO_DESATIVAR') && this.outraPessoa(),
  );
  /** A aba Permissões: ninguém altera as próprias, e o proprietário não tem exceções (HU30). */
  readonly podeConfigurarPermissoes = computed(
    () => this.sessao.pode('USUARIO_PERMISSOES_CONFIGURAR') && this.outraPessoa(),
  );

  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.carregar());
    });
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      await this.sessao.carregarPerfil();
      const [usuario, grupos] = await Promise.all([
        this.api.invoke(buscarUsuario, { id: this.id() }),
        this.sessao.pode('USUARIO_GRUPO_TROCAR')
          ? this.api.invoke(listarGrupo).catch(() => [])
          : Promise.resolve([]),
      ]);
      this.usuario.set(usuario);
      this.grupos.set(grupos);
      this.estado.set('pronto');
      if (this.sessao.pode('USUARIO_PERMISSOES_CONFIGURAR')) void this.carregarPermissoes(grupos);
    } catch (erro) {
      const status = lerProblema(erro).status;
      this.estado.set(
        status === 404 ? 'nao-encontrado' : status === 403 ? 'sem-permissao' : 'erro',
      );
    }
  }

  async trocarGrupo(): Promise<void> {
    const u = this.usuario()!;
    const dados: DadosTrocarGrupo = {
      nome: u.nome,
      grupoAtual: u.grupoId,
      grupos: this.grupos().filter((g) => !ehDoProprietario(g)),
      permissoes: this.permissoes(),
    };
    const grupoId = await firstValueFrom(
      this.dialog
        .open<TrocarGrupo, DadosTrocarGrupo, string>(TrocarGrupo, { data: dados, width: '520px' })
        .afterClosed(),
    );
    if (!grupoId || grupoId === u.grupoId) return;
    try {
      this.usuario.set(await this.api.invoke(trocarGrupo, { id: u.id, body: { grupoId } }));
      this.avisar('Grupo trocado. Vale a partir do próximo login.');
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  async desativar(): Promise<void> {
    if (!(await this.mudarSituacao(desativarUsuario))) return;
    this.avisar('Usuário desativado. A pessoa perdeu o acesso.', 'Desfazer', () =>
      this.reativar(false),
    );
  }

  async reativar(avisar = true): Promise<void> {
    if (!(await this.mudarSituacao(reativarUsuario)) || !avisar) return;
    this.avisar('Usuário reativado.', 'Desfazer', () => this.desativar());
  }

  private async mudarSituacao(
    acao: typeof desativarUsuario | typeof reativarUsuario,
  ): Promise<boolean> {
    try {
      await this.api.invoke(acao, { id: this.id() });
      this.usuario.set(await this.api.invoke(buscarUsuario, { id: this.id() }));
      return true;
    } catch (erro) {
      this.avisarErro(erro);
      return false;
    }
  }

  private async carregarPermissoes(grupos: GrupoResponse[]): Promise<void> {
    const detalhes = await Promise.all(
      grupos.map((g) => this.api.invoke(detalhar, { id: g.id }).catch(() => null)),
    );
    this.permissoes.set(
      new Map(detalhes.filter((d) => d !== null).map((d) => [d.id, d.permissoes])),
    );
  }

  private avisarErro(erro: unknown): void {
    const { status, detail } = lerProblema(erro);
    // 422 limite-do-plano ao reativar traz a explicação no detail.
    this.avisar(status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE));
  }

  private avisar(mensagem: string, acao?: string, aoAgir?: () => void): void {
    const aviso = this.avisos.open(mensagem, acao, { duration: acao ? 8000 : 5000 });
    if (aoAgir) aviso.onAction().subscribe(aoAgir);
  }
}
