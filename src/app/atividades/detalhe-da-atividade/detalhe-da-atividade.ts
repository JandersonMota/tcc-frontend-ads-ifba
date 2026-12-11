import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { buscarAtividade } from '../../api/fn/atividades/buscar-atividade';
import { comentar } from '../../api/fn/atividades/comentar';
import { consultarHistoricoDaAtividade } from '../../api/fn/atividades/consultar-historico-da-atividade';
import { excluirAtividade } from '../../api/fn/atividades/excluir-atividade';
import { listarComentario } from '../../api/fn/atividades/listar-comentario';
import { buscarCliente } from '../../api/fn/clientes/buscar-cliente';
import { buscarProcesso } from '../../api/fn/processos/buscar-processo';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { ComentarioResponse } from '../../api/models/comentario-response';
import { RegistroAuditoriaResponse } from '../../api/models/registro-auditoria-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { Documentos } from '../../compartilhado/documentos/documentos';
import { quando } from '../../compartilhado/formatos';
import { PRIORIDADE, STATUS_ATIVIDADE } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { abrirDelegar, podeDelegar } from '../delegar/delegar';
import { FEITO, INVERSA, OPERACAO, ROTULO, Transicao, acoes } from '../transicoes';
import { tituloComNome } from '../../nucleo/layout/titulo';
import { rascunho } from '../../compartilhado/rascunho';

type Aba = 'comentarios' | 'historico' | 'documentos';
const ABAS: Aba[] = ['comentarios', 'historico', 'documentos'];
const MAXIMO_COMENTARIO = 5000;
/** Prefixo do comentário que guarda o motivo do bloqueio (a API de bloqueio não recebe motivo). */
const BLOQUEIO = 'Bloqueada: ';
// shortcut: uma página de 100 comentários e de histórico; paginar quando uma atividade passar disso.
const TAMANHO = 100;

const ACAO: Record<string, string> = {
  ATIVIDADE_CRIADA: 'criou a atividade',
  ATIVIDADE_ALTERADA: 'alterou os dados',
  ATIVIDADE_ASSUMIDA: 'assumiu a atividade',
  ATIVIDADE_COMENTADA: 'comentou',
  ATIVIDADE_DELEGADA: 'delegou a atividade',
  ATIVIDADE_NA_FILA_DA_EQUIPE: 'pôs a atividade na fila da equipe',
  ATIVIDADE_STATUS_ALTERADO: 'mudou o status',
  DOCUMENTO_ANEXADO: 'anexou um documento',
  DOCUMENTO_EXCLUIDO: 'excluiu um documento',
};

/** Uma linha do histórico em linguagem natural: "Lucas mudou o status de A fazer para Em andamento". */
export function frase(r: RegistroAuditoriaResponse, nomes: Record<string, string>): string {
  const quem = (r.usuarioId && nomes[r.usuarioId]) || 'Alguém';
  const status = (valor: unknown) => STATUS_ATIVIDADE[String(valor)]?.rotulo ?? String(valor);
  const de = r.antes?.['status'];
  const para = r.depois?.['status'];
  if (r.acao === 'ATIVIDADE_STATUS_ALTERADO' && de && para)
    return `${quem} mudou o status de ${status(de)} para ${status(para)}`;
  const responsavel = r.depois?.['responsavelId'];
  if (r.acao === 'ATIVIDADE_DELEGADA' && responsavel && nomes[responsavel])
    return `${quem} delegou a atividade para ${nomes[responsavel]}`;
  return `${quem} ${ACAO[r.acao] ?? r.acao.toLowerCase().replace(/_/g, ' ')}`;
}

/** Detalhe da atividade (HU19, HU20, HU29), especificado em docs/ux-ui/05-telas/atividades.md §6. */
@Component({
  selector: 'app-detalhe-da-atividade',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatTabsModule,
    Documentos,
  ],
  templateUrl: './detalhe-da-atividade.html',
  styleUrl: './detalhe-da-atividade.scss',
})
export class DetalheDaAtividade {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly id = input.required<string>();
  readonly aba = input<Aba, string | undefined>('comentarios', {
    transform: (v) => (ABAS.includes(v as Aba) ? (v as Aba) : 'comentarios'),
  });
  readonly indiceAba = computed(() => ABAS.indexOf(this.aba()));

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'sem-permissao'>(
    'carregando',
  );
  readonly atividade = signal<AtividadeResponse | null>(null);
  private readonly titulo = tituloComNome(this.atividade, (a) => a.titulo, 'Atividades');
  readonly processo = signal<{ id: string; numeroCnj: string } | null>(null);
  readonly cliente = signal<{ id: string; nome: string } | null>(null);
  readonly comentarios = signal<ComentarioResponse[] | null>(null);
  readonly historico = signal<RegistroAuditoriaResponse[] | null>(null);
  readonly erroComentarios = signal(false);
  readonly erroHistorico = signal(false);
  readonly nomes = signal<Record<string, string>>({});
  readonly totalDocumentos = signal<number | null>(null);
  readonly bloqueando = signal(false);
  readonly comentando = signal(false);

  readonly comentario = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(MAXIMO_COMENTARIO)],
  });
  private readonly comentarioGuardado = rascunho(this.comentario, 'comentario');
  readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: Validators.maxLength(MAXIMO_COMENTARIO - BLOQUEIO.length),
  });

  readonly HOJE = new Date().toLocaleDateString('sv-SE');
  readonly MAXIMO_COMENTARIO = MAXIMO_COMENTARIO;
  readonly quando = quando;
  readonly PRIORIDADE = PRIORIDADE;
  readonly STATUS = STATUS_ATIVIDADE;
  readonly ROTULO = ROTULO;
  readonly frase = frase;

  readonly acoesAtuais = computed(() => {
    const a = this.atividade();
    return a ? acoes(a.status) : { outras: [] as Transicao[] };
  });
  readonly podeMudar = computed(() => {
    const a = this.atividade();
    return (
      !!a && (a.responsavelId === this.sessao.perfil()?.id || this.sessao.pode('ATIVIDADE_EDITAR'))
    );
  });
  readonly podeDelegar = computed(() => {
    const a = this.atividade();
    return !!a && this.sessao.pode('ATIVIDADE_DELEGAR') && podeDelegar(a);
  });
  /** O comentário mais recente com o motivo do bloqueio, para a faixa. */
  readonly bloqueio = computed(() =>
    this.atividade()?.status === 'BLOQUEADA'
      ? (this.comentarios() ?? []).filter((c) => c.texto.startsWith(BLOQUEIO)).at(-1)
      : undefined,
  );
  readonly motivoDoBloqueio = (c: ComentarioResponse) => c.texto.slice(BLOQUEIO.length);
  /** Quem será notificado ao comentar: o responsável, se não for você. */
  readonly notificado = computed(() => {
    const r = this.atividade()?.responsavelId;
    return r && r !== this.sessao.perfil()?.id ? (this.nomes()[r] ?? 'O responsável') : null;
  });

  constructor() {
    this.comentarioGuardado.restaurar();
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
    const perfil = this.sessao.perfil();
    if (perfil) this.nomes.set({ [perfil.id]: perfil.nome });
    if (this.sessao.pode('USUARIO_VISUALIZAR')) void this.carregarNomes();
  }

  async carregar(id = this.id()): Promise<void> {
    this.estado.set('carregando');
    let a: AtividadeResponse;
    try {
      a = await this.api.invoke(buscarAtividade, { id });
    } catch (erro) {
      const status = lerProblema(erro).status;
      this.estado.set(
        status === 404 ? 'nao-encontrado' : status === 403 ? 'sem-permissao' : 'erro',
      );
      return;
    }
    this.atividade.set(a);
    this.estado.set('pronto');
    // Os vínculos e as abas carregam à parte: o erro de um não derruba o detalhe.
    void this.carregarVinculos(a);
    void this.carregarComentarios();
    void this.carregarHistorico();
  }

  async carregarComentarios(): Promise<void> {
    this.erroComentarios.set(false);
    try {
      const pagina = await this.api.invoke(listarComentario, { id: this.id(), size: TAMANHO });
      this.comentarios.set(pagina.content);
    } catch {
      this.erroComentarios.set(true);
    }
  }

  async carregarHistorico(): Promise<void> {
    this.erroHistorico.set(false);
    try {
      const pagina = await this.api.invoke(consultarHistoricoDaAtividade, {
        id: this.id(),
        size: TAMANHO,
      });
      this.historico.set(pagina.content);
    } catch {
      this.erroHistorico.set(true);
    }
  }

  mudarAba(indice: number): void {
    this.router.navigate([], {
      queryParams: { aba: indice ? ABAS[indice] : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  async transicao(t: Transicao, avisar = true): Promise<void> {
    const a = this.atividade()!;
    if (t === 'bloquear') {
      this.motivo.reset();
      this.bloqueando.set(true);
      return;
    }
    if (t === 'cancelar') {
      const resposta = await confirmar(this.dialog, {
        titulo: `Cancelar a atividade "${a.titulo}"?`,
        consequencia: 'Cancelada é um estado final: ela não poderá ser reaberta.',
        rotuloConfirmar: 'Cancelar atividade',
      });
      if (resposta !== 'confirmar') return;
    }
    await this.executar(t, avisar);
  }

  /** Bloquear faz duas chamadas: `bloquear` e, com motivo, `comentar` "Bloqueada: {motivo}". */
  async bloquear(): Promise<void> {
    if (this.motivo.invalid) return;
    const motivo = this.motivo.value.trim();
    if (!(await this.executar('bloquear', true))) return;
    this.bloqueando.set(false);
    if (!motivo) return;
    try {
      await this.api.invoke(comentar, { id: this.id(), body: { texto: BLOQUEIO + motivo } });
    } catch {
      this.avisos.open(
        'Bloqueada, mas o motivo não foi salvo. Escreva-o nos comentários.',
        undefined,
        {
          duration: 8000,
        },
      );
    }
    await this.carregarComentarios();
    await this.carregarHistorico();
  }

  async enviarComentario(): Promise<void> {
    const texto = this.comentario.value.trim();
    if (!texto || this.comentario.invalid || this.comentando()) {
      this.comentario.markAsTouched();
      return;
    }
    this.comentando.set(true);
    try {
      await this.api.invoke(comentar, { id: this.id(), body: { texto } });
      this.comentario.reset();
      this.comentarioGuardado.limpar();
      await this.carregarComentarios();
    } catch (erro) {
      this.avisarErro(erro);
    } finally {
      this.comentando.set(false);
    }
  }

  async delegar(): Promise<void> {
    const delegacao = await abrirDelegar(this.dialog, this.atividade()!);
    if (!delegacao) return;
    this.atividade.set(delegacao.atividade);
    this.avisos.open(delegacao.mensagem, undefined, { duration: 5000 });
    void this.carregarHistorico();
  }

  async excluir(): Promise<void> {
    const a = this.atividade()!;
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir a atividade "${a.titulo}"?`,
      consequencia:
        'A atividade, os comentários e os documentos serão apagados de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir atividade',
    });
    if (resposta !== 'confirmar') return;
    try {
      await this.api.invoke(excluirAtividade, { id: a.id });
      this.avisos.open('Atividade excluída.', undefined, { duration: 5000 });
      await this.router.navigate(['/atividades']);
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  /** Executa a transição e recarrega a atividade; avisa com a inversa quando ela existe. */
  private async executar(t: Transicao, avisar: boolean): Promise<boolean> {
    try {
      await this.api.invoke(OPERACAO[t], { id: this.id() });
      this.atividade.set(await this.api.invoke(buscarAtividade, { id: this.id() }));
      void this.carregarHistorico();
      const inversa = INVERSA[t];
      if (avisar) {
        const aviso = this.avisos.open(FEITO[t], inversa && ROTULO[inversa], {
          duration: inversa ? 8000 : 5000,
        });
        if (inversa) aviso.onAction().subscribe(() => this.executar(inversa, false));
      }
      return true;
    } catch (erro) {
      if (lerProblema(erro).codigo === 'transicao-de-status-invalida') {
        this.avisos.open(
          'Esta ação não está disponível no status atual. A tela foi atualizada.',
          undefined,
          { duration: 5000 },
        );
        void this.carregar();
      } else {
        this.avisarErro(erro);
      }
      return false;
    }
  }

  private async carregarVinculos(a: AtividadeResponse): Promise<void> {
    const [processo, cliente] = await Promise.allSettled([
      a.processoId ? this.api.invoke(buscarProcesso, { id: a.processoId }) : null,
      a.clienteId ? this.api.invoke(buscarCliente, { id: a.clienteId }) : null,
    ]);
    if (processo.status === 'fulfilled' && processo.value)
      this.processo.set({ id: processo.value.id, numeroCnj: processo.value.numeroCnj });
    if (cliente.status === 'fulfilled' && cliente.value)
      this.cliente.set({ id: cliente.value.id, nome: cliente.value.nome });
  }

  private async carregarNomes(): Promise<void> {
    try {
      const pagina = await this.api.invoke(listarUsuario, { size: 200 });
      this.nomes.update((n) => ({
        ...n,
        ...Object.fromEntries(pagina.content.map((u) => [u.id, u.nome])),
      }));
    } catch {
      // Sem os nomes, aparecem "Alguém" e "O responsável".
    }
  }

  private avisarErro(erro: unknown): void {
    const { status, detail } = lerProblema(erro);
    this.avisos.open(
      status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
      undefined,
      { duration: 5000 },
    );
  }
}
