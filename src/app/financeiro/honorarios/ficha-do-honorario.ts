import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { buscarCliente } from '../../api/fn/clientes/buscar-cliente';
import { buscarContrato } from '../../api/fn/financeiro/buscar-contrato';
import { buscarHonorario } from '../../api/fn/financeiro/buscar-honorario';
import { excluirHonorario } from '../../api/fn/financeiro/excluir-honorario';
import { listarContaReceber } from '../../api/fn/financeiro/listar-conta-receber';
import { buscarProcesso } from '../../api/fn/processos/buscar-processo';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { HonorarioResponse } from '../../api/models/honorario-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { moeda } from '../../compartilhado/formatos';
import { STATUS_CONTA, TIPO_HONORARIO } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { tituloComNome } from '../../nucleo/layout/titulo';

const centavos = (n: number) => Math.round(n * 100) / 100;

/** Cobrado (contas não canceladas), recebido (o que já foi pago nelas) e a cobrar (o que ainda não virou conta). */
export function resumoDoHonorario(valor: number, contas: ContaReceberResponse[]) {
  const validas = contas.filter((c) => c.status !== 'CANCELADA');
  const cobrado = centavos(validas.reduce((t, c) => t + c.valor, 0));
  const recebido = centavos(validas.reduce((t, c) => t + c.valorPago, 0));
  return { cobrado, recebido, aCobrar: centavos(Math.max(valor - cobrado, 0)) };
}

/** Ficha do honorário (T26, HU22): dados, cobrado × recebido × a cobrar e as contas ligadas. */
@Component({
  selector: 'app-ficha-do-honorario',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './ficha-do-honorario.html',
  styleUrl: './honorarios.scss',
})
export class FichaDoHonorario {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly id = input.required<string>();

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'sem-permissao'>(
    'carregando',
  );
  readonly honorario = signal<HonorarioResponse | null>(null);
  private readonly titulo = tituloComNome(this.honorario, (h) => h.descricao, 'Honorários');
  readonly contas = signal<ContaReceberResponse[] | null>(null);
  readonly erroContas = signal(false);
  readonly cliente = signal<string | null>(null);
  readonly processo = signal<string | null>(null);
  readonly contrato = signal<string | null>(null);

  readonly TIPO = TIPO_HONORARIO;
  readonly STATUS_CONTA = STATUS_CONTA;
  readonly moeda = moeda;
  readonly resumo = computed(() => {
    const h = this.honorario();
    return h && this.contas() ? resumoDoHonorario(h.valor, this.contas()!) : null;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
  }

  async carregar(id = this.id()): Promise<void> {
    this.estado.set('carregando');
    let h: HonorarioResponse;
    try {
      h = await this.api.invoke(buscarHonorario, { id });
    } catch (erro) {
      const status = lerProblema(erro).status;
      this.estado.set(
        status === 404 ? 'nao-encontrado' : status === 403 ? 'sem-permissao' : 'erro',
      );
      return;
    }
    this.honorario.set(h);
    this.estado.set('pronto');
    void this.carregarContas();
    const [cliente, processo, contrato] = await Promise.allSettled([
      this.api.invoke(buscarCliente, { id: h.clienteId }),
      this.api.invoke(buscarProcesso, { id: h.processoId }),
      h.contratoId ? this.api.invoke(buscarContrato, { id: h.contratoId }) : null,
    ]);
    this.cliente.set(cliente.status === 'fulfilled' ? cliente.value.nome : null);
    this.processo.set(processo.status === 'fulfilled' ? processo.value.numeroCnj : null);
    this.contrato.set(contrato.status === 'fulfilled' ? (contrato.value?.objeto ?? null) : null);
  }

  async carregarContas(): Promise<void> {
    this.erroContas.set(false);
    try {
      // shortcut: até 200 contas por honorário; paginar se um honorário passar disso.
      const pagina = await this.api.invoke(listarContaReceber, {
        honorarioId: this.id(),
        size: 200,
      });
      this.contas.set(pagina.content);
    } catch {
      this.erroContas.set(true);
    }
  }

  async excluir(): Promise<void> {
    const h = this.honorario()!;
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir o honorário "${h.descricao}"?`,
      consequencia: 'O honorário será apagado de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir honorário',
    });
    if (resposta !== 'confirmar') return;
    try {
      await this.api.invoke(excluirHonorario, { id: h.id });
      this.avisos.open('Honorário excluído.', undefined, { duration: 5000 });
      await this.router.navigate(['/financeiro/honorarios']);
    } catch (erro) {
      // Inclui o honorário com contas, que a API recusa.
      const { status, detail } = lerProblema(erro);
      this.avisos.open(
        status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
        undefined,
        { duration: 6000 },
      );
    }
  }
}
