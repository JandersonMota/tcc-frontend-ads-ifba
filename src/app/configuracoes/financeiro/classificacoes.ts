import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { criarCategoria } from '../../api/fn/financeiro/criar-categoria';
import { criarCentroCusto } from '../../api/fn/financeiro/criar-centro-custo';
import { excluirCategoria } from '../../api/fn/financeiro/excluir-categoria';
import { excluirCentroCusto } from '../../api/fn/financeiro/excluir-centro-custo';
import { listarCategoria } from '../../api/fn/financeiro/listar-categoria';
import { listarCentroCusto } from '../../api/fn/financeiro/listar-centro-custo';
import { renomearCategoria } from '../../api/fn/financeiro/renomear-categoria';
import { renomearCentroCusto } from '../../api/fn/financeiro/renomear-centro-custo';
import { CategoriaResponse } from '../../api/models/categoria-response';
import { CentroCustoResponse } from '../../api/models/centro-custo-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

type Chave = 'RECEITA' | 'DESPESA' | 'CENTRO';
interface Item {
  id: string;
  nome: string;
}
interface Lista {
  chave: Chave;
  titulo: string;
  /** "Nova categoria de receita", "Novo centro de custo". */
  novo: string;
  vazio: string;
  itens: Item[];
}

const porNome = (a: Item, b: Item) => a.nome.localeCompare(b.nome);

/** Texto do erro de uma operação: o detail da API (409, 422, 400) ou o de rede. */
export function mensagemDeErro(erro: unknown): string {
  const { status, detail, campos } = lerProblema(erro);
  if (status === 0 || status >= 500) return ERRO_DE_REDE;
  return campos[0]?.mensagem ?? detail ?? ERRO_DE_REDE;
}

/**
 * Categorias e centros de custo (T37, HU31, docs/ux-ui/05-telas/configuracoes.md §5).
 * Criar e renomear na própria linha: Enter salva, Esc cancela.
 */
@Component({
  selector: 'app-classificacoes',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './classificacoes.html',
  styleUrl: './classificacoes.scss',
})
export class Classificacoes {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  private readonly categorias = signal<CategoriaResponse[]>([]);
  private readonly centros = signal<CentroCustoResponse[]>([]);
  /** Id do item em renomeação. */
  readonly editando = signal<string | null>(null);
  /** Onde está o erro: id do item ou a chave da linha "novo". */
  readonly erro = signal<{ onde: string; texto: string } | null>(null);
  readonly salvando = signal(false);

  readonly listas = computed<Lista[]>(() => [
    {
      chave: 'RECEITA',
      titulo: 'Categorias de receita',
      novo: 'Nova categoria de receita',
      vazio: 'Nenhuma categoria de receita ainda.',
      itens: this.categorias().filter((c) => c.tipo === 'RECEITA'),
    },
    {
      chave: 'DESPESA',
      titulo: 'Categorias de despesa',
      novo: 'Nova categoria de despesa',
      vazio: 'Nenhuma categoria de despesa ainda.',
      itens: this.categorias().filter((c) => c.tipo === 'DESPESA'),
    },
    {
      chave: 'CENTRO',
      titulo: 'Centros de custo',
      novo: 'Novo centro de custo',
      vazio: 'Nenhum centro de custo ainda.',
      itens: this.centros(),
    },
  ]);

  private readonly campoDeEdicao = viewChild<ElementRef<HTMLInputElement>>('edicao');

  constructor() {
    void this.carregar();
    effect(() => this.campoDeEdicao()?.nativeElement.focus());
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      const [categorias, centros] = await Promise.all([
        this.api.invoke(listarCategoria),
        this.api.invoke(listarCentroCusto),
        this.sessao.carregarPerfil(),
      ]);
      this.categorias.set([...categorias].sort(porNome));
      this.centros.set([...centros].sort(porNome));
      this.estado.set('pronto');
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  editar(item: Item): void {
    this.erro.set(null);
    this.editando.set(item.id);
  }

  cancelar(): void {
    this.erro.set(null);
    this.editando.set(null);
  }

  erroEm(onde: string): string | undefined {
    const erro = this.erro();
    return erro?.onde === onde ? erro.texto : undefined;
  }

  async criar(lista: Lista, campo: HTMLInputElement): Promise<void> {
    const nome = campo.value.trim();
    if (!nome) return this.erro.set({ onde: lista.chave, texto: 'Informe o nome.' });
    await this.salvar(lista.chave, async () => {
      if (lista.chave === 'CENTRO') {
        const novo = await this.api.invoke(criarCentroCusto, { body: { nome } });
        this.centros.update((l) => [...l, novo].sort(porNome));
      } else {
        const nova = await this.api.invoke(criarCategoria, { body: { nome, tipo: lista.chave } });
        this.categorias.update((l) => [...l, nova].sort(porNome));
      }
      campo.value = '';
    });
  }

  async renomear(lista: Lista, item: Item, campo: HTMLInputElement): Promise<void> {
    const nome = campo.value.trim();
    if (!nome) return this.erro.set({ onde: item.id, texto: 'Informe o nome.' });
    if (nome === item.nome) return this.cancelar();
    await this.salvar(item.id, async () => {
      if (lista.chave === 'CENTRO') {
        const salvo = await this.api.invoke(renomearCentroCusto, { id: item.id, body: { nome } });
        this.centros.update((l) => l.map((c) => (c.id === salvo.id ? salvo : c)).sort(porNome));
      } else {
        const salva = await this.api.invoke(renomearCategoria, { id: item.id, body: { nome } });
        this.categorias.update((l) => l.map((c) => (c.id === salva.id ? salva : c)).sort(porNome));
      }
      this.editando.set(null);
    });
  }

  async excluir(lista: Lista, item: Item): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir ${item.nome}?`,
      consequencia: 'Deixa de aparecer nas opções de contas, receitas e despesas.',
      rotuloConfirmar: 'Excluir',
    });
    if (resposta !== 'confirmar') return;
    try {
      if (lista.chave === 'CENTRO') {
        await this.api.invoke(excluirCentroCusto, { id: item.id });
        this.centros.update((l) => l.filter((c) => c.id !== item.id));
      } else {
        await this.api.invoke(excluirCategoria, { id: item.id });
        this.categorias.update((l) => l.filter((c) => c.id !== item.id));
      }
      this.avisos.open(`Excluído: ${item.nome}.`, undefined, { duration: 4000 });
    } catch (erro) {
      // 422 categoria-em-uso / centro-custo-em-uso: em vez de excluir, renomear.
      const emUso = lerProblema(erro).status === 422 && this.sessao.pode('FINANCEIRO_EDITAR');
      const aviso = this.avisos.open(mensagemDeErro(erro), emUso ? 'Renomear' : undefined, {
        duration: 8000,
      });
      aviso.onAction().subscribe(() => this.editar(item));
    }
  }

  private async salvar(onde: string, operacao: () => Promise<void>): Promise<void> {
    this.salvando.set(true);
    this.erro.set(null);
    try {
      await operacao();
    } catch (erro) {
      this.erro.set({ onde, texto: mensagemDeErro(erro) });
    } finally {
      this.salvando.set(false);
    }
  }
}
