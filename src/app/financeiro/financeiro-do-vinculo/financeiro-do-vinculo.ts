import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { listarContaReceber } from '../../api/fn/financeiro/listar-conta-receber';
import { listarContrato } from '../../api/fn/financeiro/listar-contrato';
import { listarHonorario } from '../../api/fn/financeiro/listar-honorario';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { ContratoResponse } from '../../api/models/contrato-response';
import { HonorarioResponse } from '../../api/models/honorario-response';
import { moeda } from '../../compartilhado/formatos';
import { STATUS_CONTA, STATUS_CONTRATO, TIPO_HONORARIO } from '../../compartilhado/rotulos';
import { Sessao } from '../../nucleo/sessao/sessao';
import { totais } from '../contas/contas';
import { situacaoDoContrato } from '../contratos/contratos';

// shortcut: até 100 contas, honorários e contratos por cliente ou processo; paginar quando passar disso.
const TAMANHO = 100;

/** Em aberto e atrasado (saldos), e recebido (o que já foi pago nas não canceladas). */
export function resumoFinanceiro(contas: ContaReceberResponse[]) {
  const recebido = contas
    .filter((c) => c.status !== 'CANCELADA')
    .reduce((t, c) => t + c.valorPago, 0);
  return { ...totais(contas), recebido: Math.round(recebido * 100) / 100 };
}

/** Aba Financeiro da ficha do cliente (T11) e do processo (T15): contas a receber, honorários e contratos. */
@Component({
  selector: 'app-financeiro-do-vinculo',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './financeiro-do-vinculo.html',
  styleUrl: './financeiro-do-vinculo.scss',
})
export class FinanceiroDoVinculo {
  private readonly api = inject(Api);
  readonly sessao = inject(Sessao);

  readonly vinculo = input.required<'cliente' | 'processo'>();
  readonly id = input.required<string>();
  /** Cliente do processo, quando há um só: vai junto no [+ Nova conta]. */
  readonly clienteId = input<string>();

  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly contas = signal<ContaReceberResponse[]>([]);
  readonly honorarios = signal<HonorarioResponse[]>([]);
  readonly contratos = signal<ContratoResponse[]>([]);
  readonly resumo = computed(() => resumoFinanceiro(this.contas()));
  readonly cliente = computed(() => (this.vinculo() === 'cliente' ? this.id() : this.clienteId()));

  readonly STATUS_CONTA = STATUS_CONTA;
  readonly STATUS_CONTRATO = STATUS_CONTRATO;
  readonly TIPO = TIPO_HONORARIO;
  readonly situacao = situacaoDoContrato;
  readonly moeda = moeda;

  constructor() {
    effect(() => {
      const vinculo = this.vinculo();
      const id = this.id();
      untracked(() => this.carregar(vinculo, id));
    });
  }

  async carregar(vinculo = this.vinculo(), id = this.id()): Promise<void> {
    this.estado.set('carregando');
    const filtro =
      vinculo === 'cliente' ? { clienteId: id, size: TAMANHO } : { processoId: id, size: TAMANHO };
    try {
      const [honorarios, contratos] = await Promise.all([
        this.api.invoke(listarHonorario, filtro),
        this.api.invoke(listarContrato, filtro),
      ]);
      // A API não filtra contas por processo: as do processo são as dos honorários dele.
      const contas =
        vinculo === 'cliente'
          ? (await this.api.invoke(listarContaReceber, { clienteId: id, size: TAMANHO })).content
          : (
              await Promise.all(
                honorarios.content.map((h) =>
                  this.api.invoke(listarContaReceber, { honorarioId: h.id, size: TAMANHO }),
                ),
              )
            ).flatMap((p) => p.content);
      this.honorarios.set(honorarios.content);
      this.contratos.set(contratos.content);
      this.contas.set(contas.sort((a, b) => a.vencimento.localeCompare(b.vencimento)));
      this.estado.set('pronto');
    } catch {
      this.estado.set('erro');
    }
  }
}
