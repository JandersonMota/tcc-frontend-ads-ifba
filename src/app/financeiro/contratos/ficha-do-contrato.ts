import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { buscarCliente } from '../../api/fn/clientes/buscar-cliente';
import { buscarContrato } from '../../api/fn/financeiro/buscar-contrato';
import { cancelarContrato } from '../../api/fn/financeiro/cancelar-contrato';
import { encerrar } from '../../api/fn/financeiro/encerrar';
import { excluirContrato } from '../../api/fn/financeiro/excluir-contrato';
import { listarHonorario } from '../../api/fn/financeiro/listar-honorario';
import { reabrirContrato } from '../../api/fn/financeiro/reabrir-contrato';
import { buscarProcesso } from '../../api/fn/processos/buscar-processo';
import { ContratoResponse } from '../../api/models/contrato-response';
import { HonorarioResponse } from '../../api/models/honorario-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { Documentos } from '../../compartilhado/documentos/documentos';
import { moeda } from '../../compartilhado/formatos';
import { STATUS_CONTRATO, TIPO_HONORARIO } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { situacaoDoContrato } from './contratos';
import { tituloComNome } from '../../nucleo/layout/titulo';

type Acao = 'encerrar' | 'cancelar' | 'reabrir';
const ACOES = {
  encerrar: {
    fn: encerrar,
    titulo: 'Encerrar o contrato?',
    consequencia: 'Ele deixa de aceitar honorários novos. Os já ligados continuam nele.',
    rotulo: 'Encerrar contrato',
    feito: 'Contrato encerrado.',
  },
  cancelar: {
    fn: cancelarContrato,
    titulo: 'Cancelar o contrato?',
    consequencia:
      'Ele deixa de aceitar honorários novos. Os já ligados continuam nele. Você pode reabrir depois.',
    rotulo: 'Cancelar contrato',
    feito: 'Contrato cancelado.',
  },
  reabrir: {
    fn: reabrirContrato,
    titulo: 'Reabrir o contrato?',
    consequencia: 'Ele volta a ficar vigente e a aceitar honorários.',
    rotulo: 'Reabrir',
    feito: 'Contrato reaberto.',
  },
};

/** Ficha do contrato (T28, HU31): valor × honorários × disponível, honorários ligados e documentos. */
@Component({
  selector: 'app-ficha-do-contrato',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, MatMenuModule, Documentos],
  templateUrl: './ficha-do-contrato.html',
  styleUrl: '../honorarios/honorarios.scss',
})
export class FichaDoContrato {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly id = input.required<string>();

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'sem-permissao'>(
    'carregando',
  );
  readonly contrato = signal<ContratoResponse | null>(null);
  private readonly titulo = tituloComNome(this.contrato, (c) => c.objeto, 'Contratos');
  readonly honorarios = signal<HonorarioResponse[] | null>(null);
  readonly erroHonorarios = signal(false);
  readonly cliente = signal<string | null>(null);
  readonly processo = signal<string | null>(null);
  readonly totalDocumentos = signal<number | null>(null);
  readonly ocupado = signal(false);

  readonly STATUS = STATUS_CONTRATO;
  readonly TIPO = TIPO_HONORARIO;
  readonly situacao = situacaoDoContrato;
  readonly moeda = moeda;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
  }

  async carregar(id = this.id()): Promise<void> {
    this.estado.set('carregando');
    let c: ContratoResponse;
    try {
      c = await this.api.invoke(buscarContrato, { id });
    } catch (erro) {
      const status = lerProblema(erro).status;
      this.estado.set(
        status === 404 ? 'nao-encontrado' : status === 403 ? 'sem-permissao' : 'erro',
      );
      return;
    }
    this.contrato.set(c);
    this.estado.set('pronto');
    void this.carregarHonorarios();
    const [cliente, processo] = await Promise.allSettled([
      this.api.invoke(buscarCliente, { id: c.clienteId }),
      c.processoId ? this.api.invoke(buscarProcesso, { id: c.processoId }) : null,
    ]);
    this.cliente.set(cliente.status === 'fulfilled' ? cliente.value.nome : null);
    this.processo.set(processo.status === 'fulfilled' ? (processo.value?.numeroCnj ?? null) : null);
  }

  async carregarHonorarios(): Promise<void> {
    this.erroHonorarios.set(false);
    try {
      // shortcut: até 200 honorários por contrato; paginar se passar disso.
      const pagina = await this.api.invoke(listarHonorario, { contratoId: this.id(), size: 200 });
      this.honorarios.set(pagina.content);
    } catch {
      this.erroHonorarios.set(true);
    }
  }

  async mudar(acao: Acao): Promise<void> {
    const a = ACOES[acao];
    const resposta = await confirmar(this.dialog, {
      titulo: a.titulo,
      consequencia: a.consequencia,
      rotuloConfirmar: a.rotulo,
    });
    if (resposta !== 'confirmar') return;
    await this.executar(async () => {
      this.contrato.set(await this.api.invoke(a.fn, { id: this.id() }));
      this.avisos.open(a.feito, undefined, { duration: 5000 });
    });
  }

  async excluir(): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir o contrato "${this.contrato()!.objeto}"?`,
      consequencia:
        'O contrato e os documentos dele serão apagados de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir contrato',
    });
    if (resposta !== 'confirmar') return;
    await this.executar(async () => {
      await this.api.invoke(excluirContrato, { id: this.id() });
      this.avisos.open('Contrato excluído.', undefined, { duration: 5000 });
      await this.router.navigate(['/financeiro/contratos']);
    });
  }

  private async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await acao();
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      this.avisos.open(
        status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
        undefined,
        { duration: 6000 },
      );
    } finally {
      this.ocupado.set(false);
    }
  }
}
