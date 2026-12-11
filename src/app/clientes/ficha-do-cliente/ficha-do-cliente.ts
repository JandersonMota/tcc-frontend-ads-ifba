import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { buscarCliente } from '../../api/fn/clientes/buscar-cliente';
import { desativarCliente } from '../../api/fn/clientes/desativar-cliente';
import { excluirCliente } from '../../api/fn/clientes/excluir-cliente';
import { reativarCliente } from '../../api/fn/clientes/reativar-cliente';
import { listarProcessosDoCliente } from '../../api/fn/processos/listar-processos-do-cliente';
import { ClienteResponse } from '../../api/models/cliente-response';
import { PagedModelProcessoResponse } from '../../api/models/paged-model-processo-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { Documentos } from '../../compartilhado/documentos/documentos';
import { DocumentoPipe, TelefonePipe } from '../../compartilhado/formatos';
import { ESTADO_CIVIL, STATUS_PROCESSO, rotulo } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { FinanceiroDoVinculo } from '../../financeiro/financeiro-do-vinculo/financeiro-do-vinculo';
import { Sessao } from '../../nucleo/sessao/sessao';
import { tituloComNome } from '../../nucleo/layout/titulo';

type Estado = 'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'sem-permissao';
type Aba = 'dados' | 'processos' | 'financeiro' | 'documentos';

const ABAS: Aba[] = ['dados', 'processos', 'financeiro', 'documentos'];
// shortcut: só a 1ª página de processos; paginar quando um cliente passar disso.
const TAMANHO = 50;

/**
 * Ficha do cliente (HU13, HU17), especificada em docs/ux-ui/05-telas/clientes.md §3.
 * A aba vive na URL (?aba=). Falta a aba Financeiro.
 */
@Component({
  selector: 'app-ficha-do-cliente',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTabsModule,
    DocumentoPipe,
    TelefonePipe,
    Documentos,
    FinanceiroDoVinculo,
  ],
  templateUrl: './ficha-do-cliente.html',
  styleUrl: './ficha-do-cliente.scss',
})
export class FichaDoCliente {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  readonly id = input.required<string>();
  readonly aba = input<Aba, string | undefined>('dados', {
    transform: (v) => (ABAS.includes(v as Aba) ? (v as Aba) : 'dados'),
  });
  /** A aba Financeiro só existe para quem vê o financeiro. */
  readonly abas = computed(() =>
    ABAS.filter((a) => a !== 'financeiro' || this.sessao.pode('FINANCEIRO_VISUALIZAR')),
  );
  readonly indiceAba = computed(() => Math.max(0, this.abas().indexOf(this.aba())));

  readonly estado = signal<Estado>('carregando');
  readonly cliente = signal<ClienteResponse | null>(null);
  private readonly titulo = tituloComNome(this.cliente, (c) => c.nome, 'Clientes');
  readonly processos = signal<PagedModelProcessoResponse | null>(null);
  readonly erroProcessos = signal(false);
  readonly totalDocumentos = signal<number | null>(null);

  readonly estadoCivil = (valor: string) => rotulo(ESTADO_CIVIL, valor);
  readonly STATUS_PROCESSO = STATUS_PROCESSO;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.carregar(id));
    });
  }

  async carregar(id = this.id()): Promise<void> {
    this.estado.set('carregando');
    try {
      this.cliente.set(await this.api.invoke(buscarCliente, { id }));
      this.estado.set('pronto');
    } catch (erro) {
      const status = lerProblema(erro).status;
      this.estado.set(
        status === 404 ? 'nao-encontrado' : status === 403 ? 'sem-permissao' : 'erro',
      );
      return;
    }
    // O erro da aba não derruba a ficha. Os documentos se carregam sozinhos (app-documentos).
    void this.carregarProcessos();
  }

  async carregarProcessos(): Promise<void> {
    this.erroProcessos.set(false);
    try {
      this.processos.set(
        await this.api.invoke(listarProcessosDoCliente, { id: this.id(), size: TAMANHO }),
      );
    } catch {
      this.erroProcessos.set(true);
    }
  }

  mudarAba(indice: number): void {
    this.router.navigate([], {
      queryParams: { aba: indice ? this.abas()[indice] : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Telefone só com dígitos e o 55 do Brasil, para os links tel: e WhatsApp. */
  internacional(telefone: string): string {
    const d = telefone.replace(/\D/g, '');
    return d.length > 11 ? d : '55' + d;
  }

  async desativar(): Promise<void> {
    if (!(await this.mudarSituacao(desativarCliente))) return;
    this.avisar('Cliente desativado.', 'Desfazer', () => this.reativar(false));
  }

  async reativar(avisar = true): Promise<void> {
    if (!(await this.mudarSituacao(reativarCliente))) return;
    if (avisar) this.avisar('Cliente reativado.', 'Desfazer', () => this.desativar());
  }

  async excluir(): Promise<void> {
    const cliente = this.cliente()!;
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir o cliente ${cliente.nome}?`,
      consequencia:
        'O cadastro e os documentos anexados serão apagados de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir cliente',
      alternativa: cliente.ativo
        ? {
            texto:
              'Se você só não quer mais vê-lo na lista, desative-o: o histórico continua guardado.',
            rotulo: 'Desativar',
          }
        : undefined,
    });
    if (resposta === 'alternativa') return this.desativar();
    if (resposta !== 'confirmar') return;

    try {
      await this.api.invoke(excluirCliente, { id: cliente.id });
      this.avisos.open('Cliente excluído.', undefined, { duration: 5000 });
      await this.router.navigate(['/clientes']);
    } catch (erro) {
      const problema = lerProblema(erro);
      // 422: cliente com processos, contratos, contas ou honorários (RN13). A saída é desativar.
      if (problema.status === 422 && cliente.ativo) {
        this.avisar(problema.detail ?? 'Este cliente não pode ser excluído.', 'Desativar', () =>
          this.desativar(),
        );
      } else {
        this.avisar(mensagemDeErro(problema.status, problema.detail));
      }
    }
  }

  /** Desativa ou reativa e recarrega o cabeçalho; em caso de erro, avisa e devolve false. */
  private async mudarSituacao(
    acao: typeof desativarCliente | typeof reativarCliente,
  ): Promise<boolean> {
    try {
      await this.api.invoke(acao, { id: this.id() });
      this.cliente.set(await this.api.invoke(buscarCliente, { id: this.id() }));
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
