import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { cancelarAudiencia } from '../../api/fn/audiencias-do-processo/cancelar-audiencia';
import { listarAudiencia } from '../../api/fn/audiencias-do-processo/listar-audiencia';
import { reabrirAudiencia } from '../../api/fn/audiencias-do-processo/reabrir-audiencia';
import { realizar } from '../../api/fn/audiencias-do-processo/realizar';
import { listarEnvolvidos } from '../../api/fn/envolvidos-do-processo/listar-envolvidos';
import { removerParte } from '../../api/fn/envolvidos-do-processo/remover-parte';
import { ParteResponse } from '../../api/models/parte-response';
import { abrirAudiencia, abrirPrazo } from './compromissos';
import { POLOS, abrirParte } from './parte';
import { cancelarPrazo } from '../../api/fn/prazos-do-processo/cancelar-prazo';
import { cumprir } from '../../api/fn/prazos-do-processo/cumprir';
import { listarPrazo } from '../../api/fn/prazos-do-processo/listar-prazo';
import { reabrirPrazo } from '../../api/fn/prazos-do-processo/reabrir-prazo';
import { buscarProcesso } from '../../api/fn/processos/buscar-processo';
import { desativarProcesso } from '../../api/fn/processos/desativar-processo';
import { excluirProcesso } from '../../api/fn/processos/excluir-processo';
import { reativarProcesso } from '../../api/fn/processos/reativar-processo';
import { suspender } from '../../api/fn/processos/suspender';
import { AudienciaResponse } from '../../api/models/audiencia-response';
import { EnvolvidosResponse } from '../../api/models/envolvidos-response';
import { PrazoResponse } from '../../api/models/prazo-response';
import { ProcessoResponse } from '../../api/models/processo-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { Documentos } from '../../compartilhado/documentos/documentos';
import { DocumentoPipe, quando } from '../../compartilhado/formatos';
import { PRIORIDADE, STATUS_PROCESSO, TIPO_AUDIENCIA, rotulo } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { FinanceiroDoVinculo } from '../../financeiro/financeiro-do-vinculo/financeiro-do-vinculo';
import { Sessao } from '../../nucleo/sessao/sessao';
import { AtividadesDoProcesso } from './atividades-do-processo';
import { Movimentacoes } from './movimentacoes';
import { tituloComNome } from '../../nucleo/layout/titulo';

type Estado = 'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'sem-permissao';
type Aba =
  'resumo' | 'envolvidos' | 'movimentacoes' | 'prazos' | 'atividades' | 'financeiro' | 'documentos';
export type Compromisso =
  | { tipo: 'prazo'; data: string; prazo: PrazoResponse }
  | { tipo: 'audiencia'; data: string; audiencia: AudienciaResponse };

const ABAS: Aba[] = [
  'resumo',
  'envolvidos',
  'movimentacoes',
  'prazos',
  'atividades',
  'financeiro',
  'documentos',
];
const hoje = () => new Date().toLocaleDateString('sv-SE');

/** Prazos e audiências numa lista só: vencidos no topo, depois por data. */
export function ordenarCompromissos(itens: Compromisso[]): Compromisso[] {
  const vencido = (c: Compromisso) => (c.tipo === 'prazo' && c.prazo.vencido ? 0 : 1);
  return [...itens].sort((a, b) => vencido(a) - vencido(b) || a.data.localeCompare(b.data));
}

/**
 * Ficha do processo (HU15, HU16, HU27), especificada em docs/ux-ui/05-telas/processos.md §3.
 * A aba vive na URL (?aba=).
 */
@Component({
  selector: 'app-ficha-do-processo',
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatMenuModule,
    MatTabsModule,
    DocumentoPipe,
    AtividadesDoProcesso,
    Documentos,
    FinanceiroDoVinculo,
    Movimentacoes,
  ],
  templateUrl: './ficha-do-processo.html',
  styleUrl: './ficha-do-processo.scss',
})
export class FichaDoProcesso {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly id = input.required<string>();
  readonly aba = input<Aba, string | undefined>('resumo', {
    transform: (v) => (ABAS.includes(v as Aba) ? (v as Aba) : 'resumo'),
  });
  /** As abas Atividades e Financeiro só existem para quem vê essas seções. */
  readonly abas = computed(() =>
    ABAS.filter(
      (a) =>
        (a !== 'financeiro' || this.sessao.pode('FINANCEIRO_VISUALIZAR')) &&
        (a !== 'atividades' || this.sessao.pode('ATIVIDADE_VISUALIZAR')),
    ),
  );
  readonly indiceAba = computed(() => Math.max(0, this.abas().indexOf(this.aba())));

  readonly estado = signal<Estado>('carregando');
  readonly processo = signal<ProcessoResponse | null>(null);
  private readonly titulo = tituloComNome(this.processo, (p) => p.numeroCnj, 'Processos');
  readonly envolvidos = signal<EnvolvidosResponse | null>(null);
  readonly prazos = signal<PrazoResponse[] | null>(null);
  readonly audiencias = signal<AudienciaResponse[] | null>(null);
  readonly erroEnvolvidos = signal(false);
  readonly erroAgenda = signal(false);
  readonly totalDocumentos = signal<number | null>(null);
  /** Filtro da aba Prazos e audiências: só os em aberto (padrão) ou todos. */
  readonly filtroAgenda = signal<'abertos' | 'todos'>('abertos');

  readonly HOJE = hoje();
  readonly quando = quando;
  readonly POLOS = POLOS;
  readonly STATUS_PROCESSO = STATUS_PROCESSO;
  readonly PRIORIDADE = PRIORIDADE;
  readonly tipoAudiencia = (valor: string) => rotulo(TIPO_AUDIENCIA, valor);

  readonly podeEditar = computed(() => this.sessao.pode('PROCESSO_EDITAR'));
  readonly ativo = computed(() => this.processo()?.status === 'ATIVO');

  /** id do usuário → nome, dos advogados do processo e da própria pessoa. */
  readonly nomes = computed(() => {
    const nomes: Record<string, string> = {};
    for (const a of this.envolvidos()?.advogados ?? []) nomes[a.id] = a.nome;
    const perfil = this.sessao.perfil();
    if (perfil) nomes[perfil.id] = perfil.nome;
    return nomes;
  });

  readonly compromissos = computed(() => {
    const abertos = this.filtroAgenda() === 'abertos';
    return ordenarCompromissos([
      ...(this.prazos() ?? [])
        .filter((p) => !abertos || p.status === 'PENDENTE')
        .map((prazo) => ({ tipo: 'prazo' as const, data: prazo.dataFim, prazo })),
      ...(this.audiencias() ?? [])
        .filter((a) => !abertos || a.status === 'AGENDADA')
        .map((audiencia) => ({ tipo: 'audiencia' as const, data: audiencia.dataHora, audiencia })),
    ]);
  });

  readonly proximoPrazo = computed(
    () =>
      (this.prazos() ?? [])
        .filter((p) => p.status === 'PENDENTE')
        .sort((a, b) => a.dataFim.localeCompare(b.dataFim))[0],
  );
  readonly proximaAudiencia = computed(() => {
    return (this.audiencias() ?? [])
      .filter((a) => a.status === 'AGENDADA' && a.dataHora.slice(0, 10) >= this.HOJE)
      .sort((a, b) => a.dataHora.localeCompare(b.dataHora))[0];
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
  }

  async carregar(id = this.id()): Promise<void> {
    this.estado.set('carregando');
    try {
      this.processo.set(await this.api.invoke(buscarProcesso, { id }));
      this.estado.set('pronto');
    } catch (erro) {
      const status = lerProblema(erro).status;
      this.estado.set(
        status === 404 ? 'nao-encontrado' : status === 403 ? 'sem-permissao' : 'erro',
      );
      return;
    }
    // O erro de uma aba não derruba a ficha. Movimentações e documentos se carregam sozinhos.
    void this.carregarEnvolvidos();
    void this.carregarAgenda();
  }

  async carregarEnvolvidos(): Promise<void> {
    this.erroEnvolvidos.set(false);
    try {
      this.envolvidos.set(await this.api.invoke(listarEnvolvidos, { id: this.id() }));
    } catch {
      this.erroEnvolvidos.set(true);
    }
  }

  async carregarAgenda(): Promise<void> {
    this.erroAgenda.set(false);
    try {
      const [prazos, audiencias] = await Promise.all([
        this.api.invoke(listarPrazo, { id: this.id() }),
        this.api.invoke(listarAudiencia, { id: this.id() }),
      ]);
      this.prazos.set(prazos);
      this.audiencias.set(audiencias);
    } catch {
      this.erroAgenda.set(true);
    }
  }

  mudarAba(indice: number): void {
    this.router.navigate([], {
      queryParams: { aba: indice ? this.abas()[indice] : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  partes(polo: string) {
    return (this.envolvidos()?.partes ?? []).filter((p) => p.polo === polo);
  }

  async adicionarParte(): Promise<void> {
    if (await abrirParte(this.dialog, { processoId: this.id() })) {
      await this.carregarEnvolvidos();
      this.avisar('Parte adicionada.');
    }
  }

  async editarParte(parte: ParteResponse): Promise<void> {
    if (await abrirParte(this.dialog, { processoId: this.id(), parte })) {
      await this.carregarEnvolvidos();
      this.avisar('Parte alterada.');
    }
  }

  async removerParte(parte: ParteResponse): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Remover ${parte.nome} das partes?`,
      consequencia: 'A parte sai do processo. Para voltar, será preciso adicioná-la de novo.',
      rotuloConfirmar: 'Remover parte',
    });
    if (resposta !== 'confirmar') return;
    try {
      await this.api.invoke(removerParte, { id: this.id(), parteId: parte.id });
      await this.carregarEnvolvidos();
      this.avisar('Parte removida.');
    } catch (erro) {
      const problema = lerProblema(erro);
      this.avisar(mensagemDeErro(problema.status, problema.detail));
    }
  }

  ehLink(local: string | null): boolean {
    return !!local && /^https?:\/\//i.test(local);
  }

  // Situação do processo

  async suspender(): Promise<void> {
    if (await this.mudarSituacao(suspender))
      this.avisar('Processo suspenso.', 'Desfazer', () => this.reativar(false));
  }

  async desativar(): Promise<void> {
    // Desfazer reativa; só é oferecido quando o processo estava ativo (reativar não volta a suspenso).
    const estavaAtivo = this.ativo();
    if (!(await this.mudarSituacao(desativarProcesso))) return;
    if (estavaAtivo) this.avisar('Processo desativado.', 'Desfazer', () => this.reativar(false));
    else this.avisar('Processo desativado.');
  }

  async reativar(avisar = true): Promise<void> {
    if ((await this.mudarSituacao(reativarProcesso)) && avisar)
      this.avisos.open('Processo reativado.', undefined, { duration: 5000 });
  }

  async excluir(): Promise<void> {
    const processo = this.processo()!;
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir o processo ${processo.numeroCnj}?`,
      consequencia:
        'O processo, as movimentações, os prazos, as audiências e os documentos serão apagados de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir processo',
      alternativa:
        processo.status !== 'DESATIVADO'
          ? {
              texto:
                'Se ele só não está mais em andamento, desative-o: o histórico continua guardado.',
              rotulo: 'Desativar',
            }
          : undefined,
    });
    if (resposta === 'alternativa') return this.desativar();
    if (resposta !== 'confirmar') return;

    try {
      await this.api.invoke(excluirProcesso, { id: processo.id });
      this.avisos.open('Processo excluído.', undefined, { duration: 5000 });
      await this.router.navigate(['/processos']);
    } catch (erro) {
      const problema = lerProblema(erro);
      // 422: processo com vínculos que impedem a exclusão. A saída é desativar.
      if (problema.status === 422 && processo.status !== 'DESATIVADO') {
        this.avisar(problema.detail ?? 'Este processo não pode ser excluído.', 'Desativar', () =>
          this.desativar(),
        );
      } else {
        this.avisar(mensagemDeErro(problema.status, problema.detail));
      }
    }
  }

  // Prazos e audiências

  /** Quem a ficha já conhece, para o responsável quando não há acesso aos usuários. */
  private pessoas() {
    return Object.entries(this.nomes()).map(([id, nome]) => ({ id, nome }));
  }

  async novoPrazo(): Promise<void> {
    if (await abrirPrazo(this.dialog, { processoId: this.id(), pessoas: this.pessoas() }))
      await this.mudarCompromisso(() => Promise.resolve(), 'Prazo registrado.');
  }

  async novaAudiencia(): Promise<void> {
    if (await abrirAudiencia(this.dialog, { processoId: this.id(), pessoas: this.pessoas() }))
      await this.mudarCompromisso(() => Promise.resolve(), 'Audiência agendada.');
  }

  async editar(item: Compromisso): Promise<void> {
    const dados = { processoId: this.id(), pessoas: this.pessoas() };
    const salvo =
      item.tipo === 'prazo'
        ? await abrirPrazo(this.dialog, { ...dados, item: item.prazo })
        : await abrirAudiencia(this.dialog, { ...dados, item: item.audiencia });
    if (salvo)
      await this.mudarCompromisso(
        () => Promise.resolve(),
        item.tipo === 'prazo' ? 'Prazo alterado.' : 'Audiência alterada.',
      );
  }

  cumprir(prazo: PrazoResponse): Promise<void> {
    return this.mudarCompromisso(
      () => this.api.invoke(cumprir, { id: this.id(), prazoId: prazo.id }),
      'Prazo cumprido.',
      () => this.reabrir({ tipo: 'prazo', data: prazo.dataFim, prazo }, false),
    );
  }

  realizar(audiencia: AudienciaResponse): Promise<void> {
    return this.mudarCompromisso(
      () => this.api.invoke(realizar, { id: this.id(), audienciaId: audiencia.id }),
      'Audiência marcada como realizada.',
      () => this.reabrir({ tipo: 'audiencia', data: audiencia.dataHora, audiencia }, false),
    );
  }

  cancelar(item: Compromisso): Promise<void> {
    return this.mudarCompromisso(
      () =>
        item.tipo === 'prazo'
          ? this.api.invoke(cancelarPrazo, { id: this.id(), prazoId: item.prazo.id })
          : this.api.invoke(cancelarAudiencia, { id: this.id(), audienciaId: item.audiencia.id }),
      item.tipo === 'prazo' ? 'Prazo cancelado.' : 'Audiência cancelada.',
      () => this.reabrir(item, false),
    );
  }

  reabrir(item: Compromisso, avisar = true): Promise<void> {
    return this.mudarCompromisso(
      () =>
        item.tipo === 'prazo'
          ? this.api.invoke(reabrirPrazo, { id: this.id(), prazoId: item.prazo.id })
          : this.api.invoke(reabrirAudiencia, { id: this.id(), audienciaId: item.audiencia.id }),
      avisar ? (item.tipo === 'prazo' ? 'Prazo reaberto.' : 'Audiência reaberta.') : null,
    );
  }

  private async mudarCompromisso(
    acao: () => Promise<unknown>,
    mensagem: string | null,
    desfazer?: () => void,
  ): Promise<void> {
    try {
      await acao();
      await this.carregarAgenda();
      if (mensagem) this.avisar(mensagem, desfazer && 'Desfazer', desfazer);
    } catch (erro) {
      const problema = lerProblema(erro);
      this.avisar(mensagemDeErro(problema.status, problema.detail));
    }
  }

  /** Muda a situação e recarrega o cabeçalho; em caso de erro, avisa e devolve false. */
  private async mudarSituacao(
    acao: typeof suspender | typeof desativarProcesso | typeof reativarProcesso,
  ): Promise<boolean> {
    try {
      await this.api.invoke(acao, { id: this.id() });
      this.processo.set(await this.api.invoke(buscarProcesso, { id: this.id() }));
      return true;
    } catch (erro) {
      const problema = lerProblema(erro);
      this.avisar(mensagemDeErro(problema.status, problema.detail));
      return false;
    }
  }

  private avisar(mensagem: string, acao?: string, aoAgir?: () => void): void {
    const aviso = this.avisos.open(mensagem, acao, { duration: acao ? 8000 : 5000 });
    if (aoAgir) aviso.onAction().subscribe(aoAgir);
  }
}

function mensagemDeErro(status: number, detail?: string): string {
  return status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE);
}
