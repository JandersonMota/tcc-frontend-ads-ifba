import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { anexarDocumentosDaAtividade } from '../../api/fn/documentos/anexar-documentos-da-atividade';
import { baixarDocumentosDaAtividade } from '../../api/fn/documentos/baixar-documentos-da-atividade';
import { excluirDocumentosDaAtividade } from '../../api/fn/documentos/excluir-documentos-da-atividade';
import { listarDocumentosDaAtividade } from '../../api/fn/documentos/listar-documentos-da-atividade';
import { anexarDocumentosDoCliente } from '../../api/fn/documentos/anexar-documentos-do-cliente';
import { anexarDocumentosDoProcesso } from '../../api/fn/documentos/anexar-documentos-do-processo';
import { baixarDocumentosDoCliente } from '../../api/fn/documentos/baixar-documentos-do-cliente';
import { baixarDocumentosDoProcesso } from '../../api/fn/documentos/baixar-documentos-do-processo';
import { excluirDocumentosDoCliente } from '../../api/fn/documentos/excluir-documentos-do-cliente';
import { excluirDocumentosDoProcesso } from '../../api/fn/documentos/excluir-documentos-do-processo';
import { listarDocumentosDoCliente } from '../../api/fn/documentos/listar-documentos-do-cliente';
import { listarDocumentosDoProcesso } from '../../api/fn/documentos/listar-documentos-do-processo';
import { anexarDocumentosDoContrato } from '../../api/fn/documentos/anexar-documentos-do-contrato';
import { baixarDocumentosDoContrato } from '../../api/fn/documentos/baixar-documentos-do-contrato';
import { excluirDocumentosDoContrato } from '../../api/fn/documentos/excluir-documentos-do-contrato';
import { listarDocumentosDoContrato } from '../../api/fn/documentos/listar-documentos-do-contrato';
import { DocumentoResponse } from '../../api/models/documento-response';
import { PagedModelDocumentoResponse } from '../../api/models/paged-model-documento-response';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { confirmar } from '../confirmacao';

const OPERACOES = {
  atividade: {
    listar: listarDocumentosDaAtividade,
    anexar: anexarDocumentosDaAtividade,
    baixar: baixarDocumentosDaAtividade,
    excluir: excluirDocumentosDaAtividade,
  },
  cliente: {
    listar: listarDocumentosDoCliente,
    anexar: anexarDocumentosDoCliente,
    baixar: baixarDocumentosDoCliente,
    excluir: excluirDocumentosDoCliente,
  },
  contrato: {
    listar: listarDocumentosDoContrato,
    anexar: anexarDocumentosDoContrato,
    baixar: baixarDocumentosDoContrato,
    excluir: excluirDocumentosDoContrato,
  },
  processo: {
    listar: listarDocumentosDoProcesso,
    anexar: anexarDocumentosDoProcesso,
    baixar: baixarDocumentosDoProcesso,
    excluir: excluirDocumentosDoProcesso,
  },
};
// shortcut: só os 50 mais recentes; paginar quando alguém passar disso.
const TAMANHO = 50;

/** Documentos de um cliente, processo, atividade ou contrato: listar, anexar, baixar e excluir (docs/ux-ui/04 §11). */
@Component({
  selector: 'app-documentos',
  imports: [DatePipe, MatButtonModule, MatIconModule],
  templateUrl: './documentos.html',
  styleUrl: './documentos.scss',
})
export class Documentos {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);

  readonly vinculo = input.required<keyof typeof OPERACOES>();
  readonly id = input.required<string>();
  /** Anexar e excluir. */
  readonly podeEditar = input(false);
  /** Total de documentos, para o rótulo da aba. */
  readonly total = output<number>();

  readonly documentos = signal<PagedModelDocumentoResponse | null>(null);
  readonly erro = signal(false);
  readonly anexando = signal(false);

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.carregar());
    });
  }

  private get operacoes() {
    return OPERACOES[this.vinculo()];
  }

  async carregar(): Promise<void> {
    this.erro.set(false);
    try {
      const pagina = await this.api.invoke(this.operacoes.listar, {
        id: this.id(),
        size: TAMANHO,
        sort: ['anexadoEm,desc'],
      });
      this.documentos.set(pagina);
      this.total.emit(pagina.page.totalElements);
    } catch {
      this.erro.set(true);
    }
  }

  async anexar(entrada: HTMLInputElement): Promise<void> {
    const arquivo = entrada.files?.[0];
    entrada.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo || this.anexando()) return;
    this.anexando.set(true);
    try {
      await this.api.invoke(this.operacoes.anexar, { id: this.id(), body: { arquivo } });
      this.avisos.open(`${arquivo.name} anexado.`, undefined, { duration: 5000 });
      await this.carregar();
    } catch (erro) {
      this.avisarErro(erro);
    } finally {
      this.anexando.set(false);
    }
  }

  async baixar(documento: DocumentoResponse): Promise<void> {
    try {
      const conteudo = await this.api.invoke(this.operacoes.baixar, {
        id: this.id(),
        documentoId: documento.id,
      });
      const url = URL.createObjectURL(conteudo);
      const link = document.createElement('a');
      link.href = url;
      link.download = documento.nomeArquivo;
      link.click();
      URL.revokeObjectURL(url);
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  async excluir(documento: DocumentoResponse): Promise<void> {
    const resposta = await confirmar(this.dialog, {
      titulo: `Excluir ${documento.nomeArquivo}?`,
      consequencia: 'O arquivo será apagado de vez. Isso não pode ser desfeito.',
      rotuloConfirmar: 'Excluir documento',
    });
    if (resposta !== 'confirmar') return;
    try {
      await this.api.invoke(this.operacoes.excluir, {
        id: this.id(),
        documentoId: documento.id,
      });
      this.avisos.open('Documento excluído.', undefined, { duration: 5000 });
      await this.carregar();
    } catch (erro) {
      this.avisarErro(erro);
    }
  }

  tamanho(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
  }

  private avisarErro(erro: unknown): void {
    const { status, detail } = lerProblema(erro);
    this.avisos.open(
      status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE),
      undefined,
      {
        duration: 5000,
      },
    );
  }
}
