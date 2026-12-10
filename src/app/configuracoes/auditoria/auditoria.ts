import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { Params, Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import {
  ConsultarAuditoria$Params,
  consultarAuditoria,
} from '../../api/fn/auditoria/consultar-auditoria';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { PagedModelRegistroAuditoriaResponse } from '../../api/models/paged-model-registro-auditoria-response';
import { RegistroAuditoriaResponse } from '../../api/models/registro-auditoria-response';
import { PaginadorEmPortugues } from '../../compartilhado/paginador';
import { lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { ENTIDADES, Entidade, acao, diferencas, ficha, identificacao } from './textos';

const ENTIDADES_VALIDAS = Object.keys(ENTIDADES);
const texto = (v?: string) => v ?? '';
/** "2026-12-05" no fuso local → instante ISO; o período da API é fechado nas duas pontas. */
const inicioDoDia = (dia: string) => new Date(`${dia}T00:00:00`).toISOString();
const fimDoDia = (dia: string) => new Date(`${dia}T23:59:59.999`).toISOString();

/**
 * Auditoria (T38, HU12, docs/ux-ui/05-telas/configuracoes.md §6): quem alterou o quê, em
 * linguagem natural, com o antes e depois dos campos que mudaram. Filtros na URL, para as
 * fichas abrirem já filtrada (?entidade=PROCESSO&entidadeId=…).
 */
@Component({
  selector: 'app-auditoria',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEmPortugues }],
  templateUrl: './auditoria.html',
  styleUrl: './auditoria.scss',
})
export class Auditoria {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  readonly sessao = inject(Sessao);
  readonly ENTIDADES = ENTIDADES;
  readonly acao = acao;
  readonly ficha = ficha;
  readonly identificacao = identificacao;

  readonly entidade = input('', {
    transform: (v?: string) => (v && ENTIDADES_VALIDAS.includes(v) ? v : ''),
  });
  readonly entidadeId = input('', { transform: texto });
  readonly usuario = input('', { transform: texto });
  readonly de = input('', { transform: texto });
  readonly ate = input('', { transform: texto });
  readonly page = input(0, { transform: (v?: string) => Math.max(0, Math.trunc(Number(v)) || 0) });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'sem-permissao'>('carregando');
  readonly resultado = signal<PagedModelRegistroAuditoriaResponse | null>(null);
  /** id → nome de quem aparece nos registros. */
  readonly nomes = signal<ReadonlyMap<string, string>>(new Map());

  readonly entidades = Object.entries(ENTIDADES);
  readonly pessoas = computed(() =>
    [...this.nomes()]
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome)),
  );
  readonly filtrado = computed(
    () => !!(this.entidade() || this.entidadeId() || this.usuario() || this.de() || this.ate()),
  );

  private readonly params = computed<ConsultarAuditoria$Params>(() => ({
    entidade: (this.entidade() || undefined) as Entidade | undefined,
    entidadeId: this.entidadeId() || undefined,
    usuario: this.usuario() || undefined,
    de: this.de() ? inicioDoDia(this.de()) : undefined,
    ate: this.ate() ? fimDoDia(this.ate()) : undefined,
    page: this.page(),
    size: 20,
  }));
  private pedido = 0;

  constructor() {
    effect(() => {
      const params = this.params();
      untracked(() => void this.carregar(params));
    });
    void this.carregarNomes();
  }

  recarregar(): void {
    void this.carregar(this.params());
  }

  async carregar(params: ConsultarAuditoria$Params): Promise<void> {
    const pedido = ++this.pedido;
    this.estado.set('carregando');
    try {
      const resultado = await this.api.invoke(consultarAuditoria, params);
      if (pedido !== this.pedido) return;
      this.resultado.set(resultado);
      this.estado.set('pronto');
    } catch (erro) {
      if (pedido !== this.pedido) return;
      this.estado.set(lerProblema(erro).status === 403 ? 'sem-permissao' : 'erro');
    }
  }

  filtrar(params: Params): void {
    void this.router.navigate([], {
      queryParams: { page: null, ...params },
      queryParamsHandling: 'merge',
    });
  }

  /** O campo de data devolve '' quando apagado. */
  filtrarData(campo: 'de' | 'ate', evento: Event): void {
    this.filtrar({ [campo]: (evento.target as HTMLInputElement).value || null });
  }

  paginar(evento: PageEvent): void {
    this.filtrar({ page: evento.pageIndex || null });
  }

  limpar(): void {
    void this.router.navigate([]);
  }

  quem(r: RegistroAuditoriaResponse): string {
    if (!r.usuarioId) return 'O sistema';
    return this.nomes().get(r.usuarioId) ?? 'Um usuário';
  }

  diferencas(r: RegistroAuditoriaResponse) {
    return diferencas(r.antes, r.depois, this.nomes());
  }

  /** Usuários do escritório, para dar nome a quem fez; sem USUARIO_VISUALIZAR, só o próprio. */
  private async carregarNomes(): Promise<void> {
    await this.sessao.carregarPerfil().catch(() => undefined);
    const nomes = new Map<string, string>();
    const eu = this.sessao.perfil();
    if (eu) nomes.set(eu.id, eu.nome);
    if (this.sessao.pode('USUARIO_VISUALIZAR')) {
      try {
        // shortcut: 1ª página de 200 usuários; basta para o plano Free.
        const usuarios = await this.api.invoke(listarUsuario, { size: 200, sort: ['nome'] });
        for (const u of usuarios.content) nomes.set(u.id, u.nome);
      } catch {
        // Sem a lista, os registros mostram "Um usuário".
      }
    }
    this.nomes.set(nomes);
  }
}
