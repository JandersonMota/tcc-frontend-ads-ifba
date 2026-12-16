import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { criarGrupo } from '../../api/fn/grupos/criar-grupo';
import { definirPermissoes } from '../../api/fn/grupos/definir-permissoes';
import { detalhar } from '../../api/fn/grupos/detalhar';
import { excluirGrupo } from '../../api/fn/grupos/excluir-grupo';
import { listarGrupo } from '../../api/fn/grupos/listar-grupo';
import { renomearGrupo } from '../../api/fn/grupos/renomear-grupo';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { DetalheGrupoResponse } from '../../api/models/detalhe-grupo-response';
import { GrupoResponse } from '../../api/models/grupo-response';
import { UsuarioResponse } from '../../api/models/usuario-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { ehDoProprietario } from '../usuarios/grupos';
import { COLUNAS, Linha, MATRIZ, diferencas, marcar, visiveis } from './matriz';
import { NomeDoGrupo } from './nome-do-grupo';
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

/**
 * Grupos e permissões (T35, HU09, docs/ux-ui/05-telas/configuracoes.md §3).
 * Quem tem USUARIO_GRUPO_TROCAR sem ser proprietário vê só os nomes: o detalhe é do proprietário.
 */
@Component({
  selector: 'app-grupos',
  imports: [DicaDeAtalho, MatButtonModule, MatCheckboxModule, MatIconModule],
  templateUrl: './grupos.html',
  styleUrl: './grupos.scss',
})
export class Grupos {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  /** Só o que quem configura tem: o resto nem aparece (ninguém dá o que não tem). */
  readonly matriz = computed(() => visiveis(MATRIZ, (c) => this.sessao.pode(c)));
  /** Colunas sem nenhuma caixa visível também somem. */
  readonly colunas = computed(() => COLUNAS.filter(([c]) => this.matriz().some((l) => l[c])));
  readonly temOutras = computed(() => this.matriz().some((l) => l.outras.length > 0));
  readonly ehDoProprietario = ehDoProprietario;

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly grupos = signal<GrupoResponse[]>([]);
  private readonly usuarios = signal<UsuarioResponse[]>([]);
  readonly grupo = signal<DetalheGrupoResponse | null>(null);
  readonly marcadas = signal(new Set<string>());
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);

  /** Pelo grupo ou por permissão individual; quem não é o proprietário só mexe no que tem. */
  readonly podeConfigurar = computed(() => this.sessao.pode('USUARIO_PERMISSOES_CONFIGURAR'));
  readonly protegido = computed(() => !!this.grupo() && ehDoProprietario(this.grupo()!));
  readonly alteracoes = computed(() =>
    diferencas(new Set(this.grupo()?.permissoes ?? []), this.marcadas()),
  );
  readonly afetados = computed(
    () => this.usuarios().filter((u) => u.ativo && u.grupoId === this.grupo()?.id).length,
  );

  constructor() {
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      await this.sessao.carregarPerfil();
      const grupos = await this.api.invoke(listarGrupo);
      this.grupos.set(grupos);
      this.estado.set('pronto');
      if (this.podeConfigurar()) {
        this.api
          .invoke(listarUsuario, { size: 100 })
          .then((p) => this.usuarios.set(p.content))
          .catch(() => undefined); // sem a contagem, o rodapé só não diz quantos são afetados
        const primeiro = grupos.find((g) => !ehDoProprietario(g)) ?? grupos[0];
        if (primeiro) await this.abrir(primeiro.id);
      }
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  async escolher(id: string): Promise<void> {
    if (id === this.grupo()?.id || !(await this.podeSair())) return;
    await this.abrir(id);
  }

  alternar(linha: Linha, codigo: string, marcado: boolean): void {
    this.marcadas.set(marcar(this.marcadas(), linha, codigo, marcado));
  }

  descartar(): void {
    this.marcadas.set(new Set(this.grupo()?.permissoes ?? []));
  }

  async salvar(): Promise<void> {
    const grupo = this.grupo()!;
    this.erro.set(null);
    this.salvando.set(true);
    try {
      this.aplicar(
        await this.api.invoke(definirPermissoes, {
          id: grupo.id,
          body: { permissoes: [...this.marcadas()] },
        }),
      );
      this.avisos.open('Permissões do grupo salvas. Valem a partir do próximo login.', undefined, {
        duration: 5000,
      });
    } catch (erro) {
      this.erro.set(mensagem(erro));
    } finally {
      this.salvando.set(false);
    }
  }

  async novo(): Promise<void> {
    if (!(await this.podeSair())) return;
    const nome = await this.pedirNome({ titulo: 'Novo grupo', rotulo: 'Criar grupo' });
    if (!nome) return;
    try {
      const grupo = await this.api.invoke(criarGrupo, { body: { nome, permissoes: [] } });
      this.grupos.update((g) => [...g, grupo]);
      this.aplicar(grupo);
      this.avisos.open(`Grupo ${grupo.nome} criado. Marque o que ele pode fazer.`, undefined, {
        duration: 5000,
      });
    } catch (erro) {
      this.avisos.open(mensagem(erro), undefined, { duration: 5000 });
    }
  }

  async renomear(): Promise<void> {
    const grupo = this.grupo()!;
    const nome = await this.pedirNome({
      titulo: 'Renomear grupo',
      rotulo: 'Renomear',
      nome: grupo.nome,
    });
    if (!nome || nome === grupo.nome) return;
    try {
      const renomeado = await this.api.invoke(renomearGrupo, { id: grupo.id, body: { nome } });
      this.grupos.update((g) => g.map((x) => (x.id === renomeado.id ? renomeado : x)));
      this.grupo.set({ ...grupo, nome: renomeado.nome });
    } catch (erro) {
      this.avisos.open(mensagem(erro), undefined, { duration: 5000 });
    }
  }

  async excluir(): Promise<void> {
    const grupo = this.grupo()!;
    if (this.afetados()) {
      this.avisos.open(
        `O grupo ${grupo.nome} tem ${this.afetados()} usuário(s). Troque o grupo deles antes de excluí-lo.`,
        undefined,
        { duration: 8000 },
      );
      return;
    }
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir o grupo ${grupo.nome}?`,
      consequencia: 'O grupo e as permissões dele deixam de existir. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir grupo',
    });
    if (resposta !== 'confirmar') return;
    try {
      await this.api.invoke(excluirGrupo, { id: grupo.id });
      const restantes = this.grupos().filter((g) => g.id !== grupo.id);
      this.grupos.set(restantes);
      this.grupo.set(null);
      this.avisos.open('Grupo excluído.', undefined, { duration: 5000 });
      const proximo = restantes.find((g) => !ehDoProprietario(g)) ?? restantes[0];
      if (proximo) await this.abrir(proximo.id);
    } catch (erro) {
      // 422 grupo-com-usuarios: a contagem local pode estar desatualizada; o detail explica.
      this.avisos.open(mensagem(erro), undefined, { duration: 8000 });
    }
  }

  async podeSair(): Promise<boolean> {
    if (!this.alteracoes()) return true;
    const resposta = await confirmar(this.dialog, {
      titulo: 'Descartar as alterações do grupo?',
      consequencia: `As ${this.alteracoes()} alterações em ${this.grupo()?.nome} não foram salvas e serão perdidas.`,
      rotuloConfirmar: 'Descartar',
    });
    return resposta === 'confirmar';
  }

  private async abrir(id: string): Promise<void> {
    this.erro.set(null);
    try {
      this.aplicar(await this.api.invoke(detalhar, { id }));
    } catch (erro) {
      this.erro.set(mensagem(erro));
    }
  }

  private aplicar(grupo: DetalheGrupoResponse): void {
    this.grupo.set(grupo);
    this.marcadas.set(new Set(grupo.permissoes));
  }

  private pedirNome(data: { titulo: string; rotulo: string; nome?: string }) {
    return firstValueFrom(
      this.dialog
        .open<NomeDoGrupo, typeof data, string>(NomeDoGrupo, { data, width: '400px' })
        .afterClosed(),
    );
  }
}

function mensagem(erro: unknown): string {
  const { status, detail } = lerProblema(erro);
  return status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE);
}
