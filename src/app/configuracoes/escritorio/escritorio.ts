import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { alterarEscritorio } from '../../api/fn/escritorio/alterar-escritorio';
import { consultarEscritorio } from '../../api/fn/escritorio/consultar-escritorio';
import { listarProcesso } from '../../api/fn/processos/listar-processo';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { EscritorioResponse } from '../../api/models/escritorio-response';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

export interface Medidor {
  rotulo: string;
  /** null quando a pessoa não pode ver a lista que daria a contagem. */
  usado: number | null;
  limite: number;
  texto: string;
}

/** "85 MB", "1 GB": potências de 1024, como o DataSize do backend. */
export function tamanho(bytes: number): string {
  const unidades = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (bytes >= 1024 && i < unidades.length - 1) {
    bytes /= 1024;
    i++;
  }
  return `${Number.isInteger(bytes) ? bytes : bytes.toFixed(1).replace('.', ',')} ${unidades[i]}`;
}

export function medidor(rotulo: string, usado: number | null, limite: number): Medidor {
  return {
    rotulo,
    usado,
    limite,
    texto: usado === null ? `até ${limite}` : `${usado} de ${limite}`,
  };
}

/**
 * Escritório (T33, docs/ux-ui/05-telas/configuracoes.md §1): nome e uso do plano.
 * shortcut: a API traz só os limites; o uso vem das listas (só as que a pessoa pode ver) e o de
 * documentos não aparece. Trocar quando GET /api/escritorio trouxer o uso.
 */
@Component({
  selector: 'app-escritorio',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './escritorio.html',
  styleUrl: './escritorio.scss',
})
export class Escritorio {
  readonly sessao = inject(Sessao);
  private readonly api = inject(Api);
  private readonly avisos = inject(MatSnackBar);

  readonly escritorio = signal<EscritorioResponse | null>(null);
  readonly medidores = signal<Medidor[]>([]);
  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly erro = signal<string | null>(null);
  readonly salvando = signal(false);
  readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, Validators.maxLength(200)]],
  });

  constructor() {
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      const [escritorio] = await Promise.all([
        this.api.invoke(consultarEscritorio),
        this.sessao.carregarPerfil(),
      ]);
      this.escritorio.set(escritorio);
      this.form.reset({ nome: escritorio.nome });
      this.estado.set('pronto');
      void this.contarUso(escritorio);
    } catch {
      this.estado.set('erro');
    }
  }

  async salvar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.erro.set(null);
    this.salvando.set(true);
    try {
      const nome = this.form.getRawValue().nome.trim();
      const escritorio = await this.api.invoke(alterarEscritorio, { body: { nome } });
      this.escritorio.set(escritorio);
      this.form.reset({ nome: escritorio.nome });
      this.avisos.open('Nome do escritório salvo.', undefined, { duration: 4000 });
    } catch (erro) {
      const problema = lerProblema(erro);
      if (!aplicarErrosNoFormulario(this.form, problema.campos)) {
        this.erro.set(problema.status === 0 ? ERRO_DE_REDE : (problema.detail ?? ERRO_DE_REDE));
      }
    } finally {
      this.salvando.set(false);
    }
  }

  private async contarUso({ limites }: EscritorioResponse): Promise<void> {
    const contar = (permissao: string, pedido: () => Promise<number>) =>
      this.sessao.pode(permissao) ? pedido().catch(() => null) : Promise.resolve(null);
    const [usuarios, clientes, processos] = await Promise.all([
      // shortcut: conta os ativos da 1ª página de 100; escritórios do plano Free cabem nela.
      contar('USUARIO_VISUALIZAR', () =>
        this.api
          .invoke(listarUsuario, { size: 100 })
          .then((p) => p.content.filter((u) => u.ativo).length),
      ),
      contar('CLIENTE_VISUALIZAR', () =>
        this.api
          .invoke(listarCliente, { situacao: 'TODOS', size: 1 })
          .then((p) => p.page.totalElements),
      ),
      contar('PROCESSO_VISUALIZAR', () =>
        this.api.invoke(listarProcesso, { size: 1 }).then((p) => p.page.totalElements),
      ),
    ]);
    this.medidores.set([
      medidor('Usuários ativos', usuarios, limites.usuariosAtivos),
      medidor('Clientes', clientes, limites.clientes),
      medidor('Processos', processos, limites.processos),
    ]);
  }

  readonly tamanho = tamanho;
}
