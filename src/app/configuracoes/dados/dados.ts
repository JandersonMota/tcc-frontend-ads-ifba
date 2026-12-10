import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioModule } from '@angular/material/radio';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { baixarPortabilidade } from '../../api/fn/portabilidade/baixar-portabilidade';
import { listarPortabilidade } from '../../api/fn/portabilidade/listar-portabilidade';
import { solicitarBackup } from '../../api/fn/portabilidade/solicitar-backup';
import { solicitarExportacao } from '../../api/fn/portabilidade/solicitar-exportacao';
import { ExportacaoRequest } from '../../api/models/exportacao-request';
import { SolicitacaoResponse } from '../../api/models/solicitacao-response';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { tamanho } from '../escritorio/escritorio';

type Conjunto = ExportacaoRequest['conjuntos'][number];
type Status = SolicitacaoResponse['status'];

export const CONJUNTOS: { codigo: Conjunto; rotulo: string }[] = [
  { codigo: 'CLIENTES', rotulo: 'Clientes' },
  { codigo: 'PROCESSOS', rotulo: 'Processos' },
  { codigo: 'ATIVIDADES', rotulo: 'Atividades' },
  { codigo: 'FINANCEIRO', rotulo: 'Financeiro' },
  { codigo: 'DOCUMENTOS', rotulo: 'Documentos' },
  { codigo: 'USUARIOS', rotulo: 'Usuários' },
  { codigo: 'ESCRITORIO', rotulo: 'Escritório' },
  { codigo: 'AUDITORIA', rotulo: 'Auditoria' },
];

export const STATUS: Record<Status, { rotulo: string; icone: string }> = {
  PENDENTE: { rotulo: 'Na fila', icone: 'schedule' },
  EM_ANDAMENTO: { rotulo: 'Gerando…', icone: 'autorenew' },
  CONCLUIDA: { rotulo: 'Pronto', icone: 'check_circle' },
  FALHOU: { rotulo: 'Falhou', icone: 'error' },
  EXPIRADA: { rotulo: 'Expirado', icone: 'history_toggle_off' },
};

const DIA = 24 * 60 * 60 * 1000;
const INTERVALO = 5000;
const AGUARDE = 'Aguarde o pedido atual terminar.';

export const emAndamento = (s: SolicitacaoResponse) =>
  s.status === 'PENDENTE' || s.status === 'EM_ANDAMENTO';

/** "Backup completo" ou "Exportação CSV · Clientes, Processos". */
export function descricao(s: SolicitacaoResponse): string {
  if (s.tipo === 'BACKUP') return 'Backup completo';
  const conjuntos = CONJUNTOS.filter((c) => s.conjuntos.includes(c.codigo)).map((c) => c.rotulo);
  return `Exportação ${s.formato} · ${conjuntos.join(', ')}`;
}

/** "expira em 6 dias", "expira hoje"; o arquivo fica 7 dias. */
export function expiracao(expiraEm: string, agora = Date.now()): string {
  const dias = Math.floor((new Date(expiraEm).getTime() - agora) / DIA);
  return dias < 1 ? 'expira hoje' : dias === 1 ? 'expira amanhã' : `expira em ${dias} dias`;
}

/**
 * Dados do escritório: backup e exportação (T39, HU35, docs/ux-ui/05-telas/configuracoes.md §7).
 * Só o proprietário. Um pedido por vez; a lista se atualiza a cada 5 s enquanto houver um em curso.
 */
@Component({
  selector: 'app-dados',
  imports: [DatePipe, MatButtonModule, MatCheckboxModule, MatIconModule, MatRadioModule],
  templateUrl: './dados.html',
  styleUrl: './dados.scss',
})
export class Dados {
  private readonly api = inject(Api);
  private readonly avisos = inject(MatSnackBar);
  readonly CONJUNTOS = CONJUNTOS;
  readonly STATUS = STATUS;
  readonly AGUARDE = AGUARDE;
  readonly descricao = descricao;
  readonly expiracao = expiracao;
  readonly tamanho = tamanho;

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly pedidos = signal<SolicitacaoResponse[]>([]);
  readonly escolhidos = signal<Conjunto[]>(['CLIENTES', 'PROCESSOS']);
  readonly formato = signal<'CSV' | 'JSON'>('CSV');
  readonly enviando = signal(false);
  readonly ocupado = computed(() => this.enviando() || this.pedidos().some(emAndamento));

  private espera?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
    void this.carregar();
  }

  async carregar(silencioso = false): Promise<void> {
    clearTimeout(this.espera);
    if (!silencioso) this.estado.set('carregando');
    try {
      const pagina = await this.api.invoke(listarPortabilidade, { size: 10 });
      this.pedidos.set(pagina.content);
      this.estado.set('pronto');
      if (pagina.content.some(emAndamento))
        this.espera = setTimeout(() => void this.carregar(true), INTERVALO);
    } catch (erro) {
      const status = lerProblema(erro).status;
      // Falha numa atualização automática: mantém a lista e tenta no próximo ciclo.
      if (silencioso && status !== 403) {
        this.espera = setTimeout(() => void this.carregar(true), INTERVALO);
        return;
      }
      this.estado.set(status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  alternar(conjunto: Conjunto, marcado: boolean): void {
    this.escolhidos.update((lista) =>
      marcado ? [...lista, conjunto] : lista.filter((c) => c !== conjunto),
    );
  }

  exportar(): Promise<void> {
    return this.pedir({ conjuntos: this.escolhidos(), formato: this.formato() });
  }

  /** [Tentar de novo] e [Pedir de novo]: o mesmo pedido outra vez. */
  repetir(s: SolicitacaoResponse): Promise<void> {
    return this.pedir(
      s.tipo === 'BACKUP' ? 'backup' : { conjuntos: s.conjuntos, formato: s.formato },
    );
  }

  async pedir(pedido: 'backup' | ExportacaoRequest): Promise<void> {
    this.enviando.set(true);
    try {
      const novo =
        pedido === 'backup'
          ? await this.api.invoke(solicitarBackup)
          : await this.api.invoke(solicitarExportacao, { body: pedido });
      this.pedidos.update((lista) => [novo, ...lista]);
      this.avisos.open('Pedido recebido. Avisamos aqui quando o arquivo ficar pronto.', undefined, {
        duration: 5000,
      });
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      // 409 portabilidade-em-andamento: alguém pediu antes; a lista mostra qual.
      this.avisos.open(status === 409 ? AGUARDE : this.texto(status, detail), undefined, {
        duration: 8000,
      });
    } finally {
      this.enviando.set(false);
    }
    void this.carregar(true);
  }

  async baixar(s: SolicitacaoResponse): Promise<void> {
    try {
      const conteudo = await this.api.invoke(baixarPortabilidade, { id: s.id });
      const url = URL.createObjectURL(conteudo);
      const link = document.createElement('a');
      link.href = url;
      const dia = s.solicitadaEm.slice(0, 10);
      link.download = `juridora-${s.tipo === 'BACKUP' ? 'backup' : 'exportacao'}-${dia}.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      // 410 arquivo-expirado: a lista passa a mostrar [Pedir de novo]. O erro chega como Blob,
      // então o texto é daqui, não do detail.
      if (status === 410) void this.carregar(true);
      this.avisos.open(
        status === 410
          ? 'O arquivo expirou. Peça de novo para gerar outro.'
          : this.texto(status, detail),
        undefined,
        { duration: 8000 },
      );
    }
  }

  private texto(status: number, detail?: string): string {
    return status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE);
  }
}
