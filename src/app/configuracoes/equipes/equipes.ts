import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { excluirEquipe } from '../../api/fn/equipes/excluir-equipe';
import { listarEquipe } from '../../api/fn/equipes/listar-equipe';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { EquipeResponse } from '../../api/models/equipe-response';
import { Membro } from '../../api/models/membro';
import { confirmar } from '../../compartilhado/confirmacao';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { DadosEquipeForm, EquipeForm } from './equipe-form';
import { DicaDeAtalho } from '../../compartilhado/dica-de-atalho';

/** "Ana Souza" → "AS". */
export const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .join('')
    .toUpperCase();

/** Equipes (T36, HU28, docs/ux-ui/05-telas/configuracoes.md §4). Criar, editar, excluir e definir os membros seguem EQUIPE_CRIAR, _EDITAR, _EXCLUIR e _MEMBROS_DEFINIR. */
@Component({
  selector: 'app-equipes',
  imports: [DicaDeAtalho, MatButtonModule, MatIconModule],
  templateUrl: './equipes.html',
  styleUrl: './equipes.scss',
})
export class Equipes {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);
  readonly iniciais = iniciais;

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly equipes = signal<EquipeResponse[]>([]);
  /** O mesmo formulário edita os dados (EQUIPE_EDITAR) e os membros (EQUIPE_MEMBROS_DEFINIR). */
  readonly podeEditar = () =>
    this.sessao.pode('EQUIPE_EDITAR') || this.sessao.pode('EQUIPE_MEMBROS_DEFINIR');

  constructor() {
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      await this.sessao.carregarPerfil();
      const equipes = await this.api.invoke(listarEquipe);
      this.equipes.set([...equipes].sort((a, b) => a.nome.localeCompare(b.nome)));
      this.estado.set('pronto');
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  /** "2 membros: Ana Souza, Bruno Lima (desativado)". */
  nomes({ membros }: EquipeResponse): string {
    if (!membros.length) return 'Sem membros';
    const nomes = membros.map((m) => m.nome + (m.ativo ? '' : ' (desativado)')).join(', ');
    return `${membros.length === 1 ? '1 membro' : membros.length + ' membros'}: ${nomes}`;
  }

  async abrir(equipe?: EquipeResponse): Promise<void> {
    const data: DadosEquipeForm = { equipe, usuarios: await this.usuarios() };
    const salva = await firstValueFrom(
      this.dialog
        .open<EquipeForm, DadosEquipeForm, EquipeResponse>(EquipeForm, { data, width: '520px' })
        .afterClosed(),
    );
    if (!salva) return;
    this.equipes.update((lista) =>
      [...lista.filter((e) => e.id !== salva.id), salva].sort((a, b) =>
        a.nome.localeCompare(b.nome),
      ),
    );
    this.avisos.open(equipe ? 'Equipe salva.' : 'Equipe criada.', undefined, { duration: 4000 });
  }

  async excluir(equipe: EquipeResponse): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir a equipe ${equipe.nome}?`,
      consequencia:
        'A equipe deixa de existir e não recebe mais atividades. As atividades já assumidas pelos membros continuam com eles.',
      rotuloConfirmar: 'Excluir equipe',
    });
    if (resposta !== 'confirmar') return;
    try {
      await this.api.invoke(excluirEquipe, { id: equipe.id });
      this.equipes.update((lista) => lista.filter((e) => e.id !== equipe.id));
      this.avisos.open('Equipe excluída.', undefined, { duration: 4000 });
    } catch (erro) {
      // 422 equipe-com-atividades-na-fila: o detail diz o que fazer.
      const { status, detail } = lerProblema(erro);
      this.avisos.open(
        status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
        undefined,
        {
          duration: 8000,
        },
      );
    }
  }

  /** Quem pode entrar numa equipe; vazio sem USUARIO_VISUALIZAR. */
  private async usuarios(): Promise<Membro[]> {
    if (!this.sessao.pode('USUARIO_VISUALIZAR')) return [];
    try {
      // shortcut: 1ª página de 200; basta para o plano Free.
      return (await this.api.invoke(listarUsuario, { size: 200, sort: ['nome'] })).content;
    } catch {
      return [];
    }
  }
}
