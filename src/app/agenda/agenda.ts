import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Api } from '../api/api';
import { listarAudiencia } from '../api/fn/audiencias-do-processo/listar-audiencia';
import { cumprir } from '../api/fn/prazos-do-processo/cumprir';
import { listarPrazo } from '../api/fn/prazos-do-processo/listar-prazo';
import { reabrirPrazo } from '../api/fn/prazos-do-processo/reabrir-prazo';
import { listarProcesso } from '../api/fn/processos/listar-processo';
import { listarUsuario } from '../api/fn/usuarios/listar-usuario';
import { AudienciaResponse } from '../api/models/audiencia-response';
import { PrazoResponse } from '../api/models/prazo-response';
import { ProcessoResponse } from '../api/models/processo-response';
import { quando } from '../compartilhado/formatos';
import { PRIORIDADE, TIPO_AUDIENCIA, rotulo } from '../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../nucleo/http/problema';
import { Sessao } from '../nucleo/sessao/sessao';

export type Item =
  | { tipo: 'prazo'; dia: string; processo: Resumo; prazo: PrazoResponse }
  | { tipo: 'audiencia'; dia: string; processo: Resumo; audiencia: AudienciaResponse };
interface Resumo {
  id: string;
  numeroCnj: string;
}
export interface Grupo {
  titulo: string;
  vencidos: boolean;
  itens: Item[];
}

const DIAS = 7;
/** Pedidos ao mesmo tempo: a API só lista prazos por processo (lacuna de GET /api/agenda). */
const PARALELOS = 6;
// shortcut: até 500 processos (5 páginas de 100); trocar tudo por GET /api/agenda?de=&ate= quando existir.
const PAGINAS = 5;

const hojeLocal = () => new Date().toLocaleDateString('sv-SE');

export function somarDias(dia: string, dias: number): string {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/**
 * Agrupa por dia: "Vencidos" (prazos pendentes antes de hoje) e um grupo por dia até `ate`.
 * Dentro do dia, audiências pela hora e prazos depois.
 */
export function agrupar(itens: Item[], hoje: string, ate: string): Grupo[] {
  const ordem = (i: Item) => (i.tipo === 'audiencia' ? i.audiencia.dataHora : `${i.dia}T99`);
  const ordenados = itens
    .filter((i) => i.dia <= ate && (i.tipo === 'prazo' || i.dia >= hoje))
    .sort((a, b) => a.dia.localeCompare(b.dia) || ordem(a).localeCompare(ordem(b)));
  const grupos: Grupo[] = [];
  for (const item of ordenados) {
    const vencidos = item.dia < hoje;
    const titulo = vencidos ? 'Vencidos' : tituloDoDia(item.dia, hoje);
    const ultimo = grupos.at(-1);
    if (ultimo?.titulo === titulo) ultimo.itens.push(item);
    else grupos.push({ titulo, vencidos, itens: [item] });
  }
  return grupos;
}

function tituloDoDia(dia: string, hoje: string): string {
  const [a, m, d] = dia.split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d));
  const semana = data.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' });
  const curta = `${semana.replace('.', '')} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
  if (dia === hoje) return `Hoje · ${curta}`;
  if (dia === somarDias(hoje, 1)) return `Amanhã · ${curta}`;
  return curta;
}

/** Agenda (HU27), especificada em docs/ux-ui/05-telas/painel.md §2: vencidos e próximos 7 dias. */
@Component({
  selector: 'app-agenda',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './agenda.html',
  styleUrl: './agenda.scss',
})
export class Agenda implements OnInit {
  private readonly api = inject(Api);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly HOJE = hojeLocal();
  readonly ATE = somarDias(this.HOJE, DIAS);
  readonly quando = quando;
  readonly PRIORIDADE = PRIORIDADE;
  readonly tipoAudiencia = (valor: string) => rotulo(TIPO_AUDIENCIA, valor);

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  /** Processos consultados / total, para a barra de progresso. */
  readonly progresso = signal({ feitos: 0, total: 0 });
  /** Processos cuja agenda não veio; a lista fica incompleta e a tela avisa. */
  readonly falhas = signal(0);
  readonly itens = signal<Item[]>([]);
  readonly nomes = signal<Record<string, string>>({});
  readonly filtro = signal<'todos' | 'prazos' | 'audiencias'>('todos');
  readonly soOsMeus = signal(false);

  readonly grupos = computed(() => {
    const eu = this.sessao.perfil()?.id;
    const filtro = this.filtro();
    const itens = this.itens().filter(
      (i) =>
        (filtro === 'todos' || (filtro === 'prazos') === (i.tipo === 'prazo')) &&
        (!this.soOsMeus() ||
          (i.tipo === 'prazo' ? i.prazo.responsavelId : i.audiencia.responsavelId) === eu),
    );
    return agrupar(itens, this.HOJE, this.ATE);
  });

  ngOnInit(): void {
    const perfil = this.sessao.perfil();
    if (perfil) this.nomes.set({ [perfil.id]: perfil.nome });
    if (this.sessao.pode('USUARIO_VISUALIZAR')) void this.carregarNomes();
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    this.falhas.set(0);
    this.progresso.set({ feitos: 0, total: 0 });
    let processos: ProcessoResponse[];
    try {
      processos = await this.listarProcessos();
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
      return;
    }
    this.progresso.set({ feitos: 0, total: processos.length });

    const itens: Item[] = [];
    let falhas = 0;
    const fila = [...processos];
    const trabalhar = async () => {
      for (let p = fila.shift(); p; p = fila.shift()) {
        try {
          itens.push(...(await this.agendaDoProcesso(p)));
        } catch {
          falhas++;
        }
        this.progresso.update((v) => ({ ...v, feitos: v.feitos + 1 }));
      }
    };
    await Promise.all(Array.from({ length: PARALELOS }, trabalhar));
    this.itens.set(itens);
    this.falhas.set(falhas);
    this.estado.set(falhas && falhas === processos.length ? 'erro' : 'pronto');
  }

  async cumprir(item: Item & { tipo: 'prazo' }): Promise<void> {
    try {
      await this.api.invoke(cumprir, { id: item.processo.id, prazoId: item.prazo.id });
      this.itens.update((lista) => lista.filter((i) => i !== item));
      const aviso = this.avisos.open('Prazo cumprido.', 'Desfazer', { duration: 8000 });
      aviso.onAction().subscribe(() => this.desfazer(item));
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  private async desfazer(item: Item & { tipo: 'prazo' }): Promise<void> {
    try {
      await this.api.invoke(reabrirPrazo, { id: item.processo.id, prazoId: item.prazo.id });
      this.itens.update((lista) => [...lista, item]);
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  /** Processos não desativados (os suspensos também têm prazos correndo). */
  private async listarProcessos(): Promise<ProcessoResponse[]> {
    const processos: ProcessoResponse[] = [];
    for (let page = 0; page < PAGINAS; page++) {
      const pagina = await this.api.invoke(listarProcesso, { page, size: 100 });
      processos.push(...pagina.content.filter((p) => p.status !== 'DESATIVADO'));
      if (page + 1 >= pagina.page.totalPages) break;
    }
    return processos;
  }

  private async agendaDoProcesso(p: ProcessoResponse): Promise<Item[]> {
    const processo = { id: p.id, numeroCnj: p.numeroCnj };
    const [prazos, audiencias] = await Promise.all([
      this.api.invoke(listarPrazo, { id: p.id, status: ['PENDENTE'] }),
      this.api.invoke(listarAudiencia, { id: p.id, status: ['AGENDADA'] }),
    ]);
    return [
      ...prazos.map((prazo) => ({ tipo: 'prazo' as const, dia: prazo.dataFim, processo, prazo })),
      ...audiencias.map((audiencia) => ({
        tipo: 'audiencia' as const,
        dia: new Date(audiencia.dataHora).toLocaleDateString('sv-SE'),
        processo,
        audiencia,
      })),
    ];
  }

  private async carregarNomes(): Promise<void> {
    try {
      const pagina = await this.api.invoke(listarUsuario, { size: 200 });
      this.nomes.update((n) => ({
        ...n,
        ...Object.fromEntries(pagina.content.map((u) => [u.id, u.nome])),
      }));
    } catch {
      // Sem os nomes, a agenda mostra só o seu.
    }
  }

  ehLink(local: string | null): boolean {
    return !!local && /^https?:\/\//i.test(local);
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
