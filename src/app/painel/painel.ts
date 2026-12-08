import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { Api } from '../api/api';
import { consultarPainel } from '../api/fn/painel/consultar-painel';
import { PainelResponse } from '../api/models/painel-response';
import { PRIORIDADE, TIPO_AUDIENCIA, rotulo } from '../compartilhado/rotulos';
import { lerProblema } from '../nucleo/http/problema';
import { Sessao } from '../nucleo/sessao/sessao';

type Estado = 'carregando' | 'pronto' | 'erro' | 'sem-permissao';
type Periodo = 'atual' | 'anterior';

/** Painel (HU26), especificado em docs/ux-ui/05-telas/painel.md. */
@Component({
  selector: 'app-painel',
  imports: [CurrencyPipe, DatePipe, RouterLink, MatButtonModule, MatIconModule, MatSelectModule],
  templateUrl: './painel.html',
  styleUrl: './painel.scss',
})
export class Painel {
  private readonly api = inject(Api);
  readonly sessao = inject(Sessao);

  readonly estado = signal<Estado>('carregando');
  readonly dados = signal<PainelResponse | null>(null);
  readonly periodo = signal<Periodo>('atual');
  private readonly dispensouAgora = signal(false);
  /** Dispensa lembrada por usuário neste navegador (preferência, não dado sigiloso). */
  readonly primeirosPassosDispensados = computed(
    () =>
      this.dispensouAgora() ||
      localStorage.getItem(chaveDispensa(this.sessao.perfil()?.id)) === '1',
  );

  readonly PRIORIDADE = PRIORIDADE;
  readonly tipoAudiencia = (tipo: string) => rotulo(TIPO_AUDIENCIA, tipo);
  readonly quando = quando;
  readonly plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

  readonly saudacao = computed(() => {
    const nome = this.sessao.perfil()?.nome.split(' ')[0];
    const hora = new Date().getHours();
    const cumprimento = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    return nome ? `${cumprimento}, ${nome}.` : `${cumprimento}.`;
  });

  /** ① Exceções que exigem atenção; vazio = a faixa não aparece. */
  readonly atencao = computed(() => {
    const d = this.dados();
    if (!d) return [];
    const itens: { texto: string; link: string; params?: Record<string, string>; acao: string }[] =
      [];
    const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
    if (d.agenda.prazos.vencidos)
      itens.push({
        texto: n(d.agenda.prazos.vencidos, 'prazo vencido', 'prazos vencidos'),
        link: '/agenda',
        acao: 'Ver prazos',
      });
    if (d.atividades.prazos.vencidos)
      itens.push({
        texto: n(d.atividades.prazos.vencidos, 'atividade atrasada', 'atividades atrasadas'),
        link: '/atividades',
        acao: 'Ver atividades',
      });
    const receber = d.financeiro?.aReceber.atrasado ?? 0;
    if (receber)
      itens.push({
        texto: `${moeda(receber)} a receber em atraso`,
        link: '/financeiro/a-receber',
        params: { status: 'ATRASADA' },
        acao: 'Ver contas a receber',
      });
    const pagar = d.financeiro?.aPagar.atrasado ?? 0;
    if (pagar)
      itens.push({
        texto: `${moeda(pagar)} a pagar em atraso`,
        link: '/financeiro/a-pagar',
        params: { status: 'ATRASADA' },
        acao: 'Ver contas a pagar',
      });
    return itens;
  });

  /** Ativação (docs/ux-ui/01 §3): o que falta para o escritório começar a usar. */
  readonly primeirosPassos = computed(() => {
    const d = this.dados();
    if (!d) return null;
    const passos = [
      { texto: 'Cadastre um cliente', link: '/clientes/novo', feito: d.clientes.ativos > 0 },
      { texto: 'Cadastre um processo', link: '/processos/novo', feito: d.processos.ativos > 0 },
      {
        texto: 'Crie e delegue uma atividade',
        link: '/atividades/nova',
        feito: d.atividades.pendentes > 0,
      },
    ];
    const feitos = passos.filter((p) => p.feito).length;
    return { passos, feitos, nenhum: feitos === 0, todos: feitos === passos.length };
  });

  constructor() {
    void this.carregar();
  }

  async carregar(): Promise<void> {
    if (!this.dados()) this.estado.set('carregando');
    const hoje = this.dados()?.hoje;
    const parametros = this.periodo() === 'anterior' && hoje ? mesAnterior(hoje) : {};
    try {
      this.dados.set(await this.api.invoke(consultarPainel, parametros));
      this.estado.set('pronto');
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  mudarPeriodo(periodo: Periodo): void {
    this.periodo.set(periodo);
    void this.carregar();
  }

  dispensarPrimeirosPassos(): void {
    localStorage.setItem(chaveDispensa(this.sessao.perfil()?.id), '1');
    this.dispensouAgora.set(true);
  }
}

function chaveDispensa(usuario?: string): string {
  return `juridora.primeiros-passos-dispensados.${usuario ?? ''}`;
}

function moeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function diaUtc(data: string): number {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Data relativa a hoje (do servidor), como as pessoas falam: "vence amanhã", "venceu há 3 dias". */
export function quando(hoje: string, data: string): string {
  const dias = Math.round((diaUtc(data) - diaUtc(hoje)) / 86_400_000);
  if (dias < -1) return `venceu há ${-dias} dias`;
  if (dias === -1) return 'venceu ontem';
  if (dias === 0) return 'vence hoje';
  if (dias === 1) return 'vence amanhã';
  if (dias < 7) return `vence em ${dias} dias`;
  const [, m, d] = data.split('-');
  return `vence em ${d}/${m}`;
}

/** Primeiro e último dia do mês anterior ao de `hoje` (AAAA-MM-DD). */
export function mesAnterior(hoje: string): { dataDe: string; dataAte: string } {
  const [a, m] = hoje.split('-').map(Number);
  const iso = (data: Date) => data.toISOString().slice(0, 10);
  return {
    dataDe: iso(new Date(Date.UTC(a, m - 2, 1))),
    dataAte: iso(new Date(Date.UTC(a, m - 1, 0))),
  };
}
