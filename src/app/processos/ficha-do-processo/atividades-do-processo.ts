import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { listarAtividade } from '../../api/fn/atividades/listar-atividade';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { quando } from '../../compartilhado/formatos';
import { PRIORIDADE, STATUS_ATIVIDADE } from '../../compartilhado/rotulos';
import { Sessao } from '../../nucleo/sessao/sessao';

const FECHADA = ['CONCLUIDA', 'CANCELADA'];

/** Em aberto primeiro, por prazo (sem prazo no fim); depois as concluídas e canceladas. */
export function separar(atividades: AtividadeResponse[]) {
  const porPrazo = (a: AtividadeResponse, b: AtividadeResponse) =>
    (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || a.titulo.localeCompare(b.titulo);
  return {
    abertas: atividades.filter((a) => !FECHADA.includes(a.status)).sort(porPrazo),
    fechadas: atividades.filter((a) => FECHADA.includes(a.status)).sort(porPrazo),
  };
}

/**
 * Aba Atividades da ficha do processo (docs/ux-ui/05-telas/processos.md, "Aba Atividades"):
 * as atividades com este processoId e [Nova atividade neste processo] com o vínculo pronto.
 */
@Component({
  selector: 'app-atividades-do-processo',
  imports: [NgTemplateOutlet, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './atividades-do-processo.html',
  styleUrl: './atividades-do-processo.scss',
})
export class AtividadesDoProcesso {
  private readonly api = inject(Api);
  readonly sessao = inject(Sessao);
  readonly STATUS = STATUS_ATIVIDADE;
  readonly PRIORIDADE = PRIORIDADE;
  readonly HOJE = new Date().toLocaleDateString('sv-SE');
  readonly quando = quando;

  readonly id = input.required<string>();

  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly atividades = signal<AtividadeResponse[]>([]);
  readonly nomes = signal<Record<string, string>>({});
  readonly grupos = computed(() => separar(this.atividades()));

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.carregar(id));
    });
  }

  async carregar(id = this.id()): Promise<void> {
    this.estado.set('carregando');
    try {
      // shortcut: até 100 atividades por processo, sem paginação; paginar se algum passar disso.
      const pagina = await this.api.invoke(listarAtividade, { processoId: id, size: 100 });
      this.atividades.set(pagina.content);
      this.estado.set('pronto');
      void this.carregarNomes();
    } catch {
      this.estado.set('erro');
    }
  }

  responsavel(a: AtividadeResponse): string {
    if (a.responsavelId) return this.nomes()[a.responsavelId] ?? 'Outra pessoa';
    return a.equipeId ? 'Na fila da equipe' : 'Sem responsável';
  }

  /** Nomes dos responsáveis: o próprio sempre; os demais só com USUARIO_VISUALIZAR. */
  private async carregarNomes(): Promise<void> {
    const eu = this.sessao.perfil();
    if (eu) this.nomes.update((n) => ({ ...n, [eu.id]: eu.nome }));
    if (!this.sessao.pode('USUARIO_VISUALIZAR') || Object.keys(this.nomes()).length > 1) return;
    try {
      const pagina = await this.api.invoke(listarUsuario, { size: 200 });
      this.nomes.update((n) => ({
        ...n,
        ...Object.fromEntries(pagina.content.map((u) => [u.id, u.nome])),
      }));
    } catch {
      // Sem a lista, aparece "Outra pessoa".
    }
  }
}
