import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { consultarPermissoesIndividuais } from '../../api/fn/usuarios/consultar-permissoes-individuais';
import { definirPermissoesIndividuais } from '../../api/fn/usuarios/definir-permissoes-individuais';
import { PermissoesDoUsuarioResponse } from '../../api/models/permissoes-do-usuario-response';
import { AREAS } from '../../compartilhado/permissoes';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

export type Origem = 'grupo' | 'concedida' | 'revogada' | null;

/** De onde vem (ou por que falta) uma permissão, dado o grupo e se ela deve valer. */
export function origem(doGrupo: string[], codigo: string, vale: boolean): Origem {
  if (doGrupo.includes(codigo)) return vale ? 'grupo' : 'revogada';
  return vale ? 'concedida' : null;
}

/** As exceções ao grupo que fazem valer exatamente `efetivas`. */
export function excecoes(doGrupo: string[], efetivas: Set<string>) {
  return {
    concedidas: [...efetivas].filter((c) => !doGrupo.includes(c)),
    revogadas: doGrupo.filter((c) => !efetivas.has(c)),
  };
}

/**
 * Aba Permissões da ficha do usuário (T34, HU30): exceções ao grupo, para quem configura as permissões.
 * Cada caixa diz se a permissão vale; a origem (do grupo, concedida, revogada) é calculada.
 */
@Component({
  selector: 'app-permissoes-do-usuario',
  imports: [MatButtonModule, MatCheckboxModule, MatIconModule],
  templateUrl: './permissoes-do-usuario.html',
  styleUrl: './permissoes-do-usuario.scss',
})
export class PermissoesDoUsuario {
  private readonly api = inject(Api);
  private readonly avisos = inject(MatSnackBar);
  private readonly sessao = inject(Sessao);

  readonly usuarioId = input.required<string>();
  /** Só o que quem configura tem: o resto nem aparece (ninguém concede o que não tem). */
  readonly areas = computed(() =>
    AREAS.map(
      ([area, acoes]) => [area, acoes.filter(([c]) => this.sessao.pode(c))] as const,
    ).filter(([, acoes]) => acoes.length > 0),
  );
  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly salvas = signal<PermissoesDoUsuarioResponse | null>(null);
  readonly efetivas = signal(new Set<string>());
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly alteracoes = computed(() => {
    const antes = new Set(this.salvas()?.efetivas ?? []);
    const agora = this.efetivas();
    return (
      [...agora].filter((c) => !antes.has(c)).length +
      [...antes].filter((c) => !agora.has(c)).length
    );
  });

  constructor() {
    effect(() => {
      this.usuarioId();
      untracked(() => void this.carregar());
    });
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      this.aplicar(await this.api.invoke(consultarPermissoesIndividuais, { id: this.usuarioId() }));
      this.estado.set('pronto');
    } catch {
      this.estado.set('erro');
    }
  }

  origem(codigo: string): Origem {
    return origem(this.salvas()?.doGrupo ?? [], codigo, this.efetivas().has(codigo));
  }

  /** Nome acessível da caixa, com a origem: "Clientes: excluir (revogada)". */
  rotulo(area: string, acao: string, o: Origem): string {
    const sufixo = { grupo: ' (do grupo)', concedida: ' (concedida)', revogada: ' (revogada)' };
    return `${area}: ${acao}${o ? sufixo[o] : ''}`;
  }

  /** O que vale numa área, para a coluna da direita. */
  valemNa(acoes: [string, string][]): string {
    const valem = acoes.filter(([c]) => this.efetivas().has(c)).map(([, rotulo]) => rotulo);
    return valem.length ? valem.join(', ') : '—';
  }

  marcar(codigo: string, vale: boolean): void {
    const efetivas = new Set(this.efetivas());
    if (vale) efetivas.add(codigo);
    else efetivas.delete(codigo);
    this.efetivas.set(efetivas);
  }

  descartar(): void {
    this.efetivas.set(new Set(this.salvas()?.efetivas ?? []));
  }

  async salvar(): Promise<void> {
    this.erro.set(null);
    this.salvando.set(true);
    try {
      const body = excecoes(this.salvas()?.doGrupo ?? [], this.efetivas());
      this.aplicar(
        await this.api.invoke(definirPermissoesIndividuais, { id: this.usuarioId(), body }),
      );
      this.avisos.open('Permissões salvas. Valem a partir do próximo login.', undefined, {
        duration: 5000,
      });
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      this.erro.set(status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE));
    } finally {
      this.salvando.set(false);
    }
  }

  private aplicar(resposta: PermissoesDoUsuarioResponse): void {
    this.salvas.set(resposta);
    this.efetivas.set(new Set(resposta.efetivas));
  }
}
