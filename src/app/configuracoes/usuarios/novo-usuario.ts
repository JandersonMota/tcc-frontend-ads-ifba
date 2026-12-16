import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { detalhar } from '../../api/fn/grupos/detalhar';
import { listarGrupo } from '../../api/fn/grupos/listar-grupo';
import { alterarUsuario } from '../../api/fn/usuarios/alterar-usuario';
import { buscarUsuario } from '../../api/fn/usuarios/buscar-usuario';
import { cadastrarUsuario } from '../../api/fn/usuarios/cadastrar-usuario';
import { GrupoResponse } from '../../api/models/grupo-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { resumoDasPermissoes } from '../../compartilhado/permissoes';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { ehDoProprietario, gerarSenha } from './grupos';

/** Novo usuário e edição de nome e e-mail (T34, HU08). Grupo e senha só no cadastro. */
@Component({
  selector: 'app-novo-usuario',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './novo-usuario.html',
  styleUrl: './novo-usuario.scss',
})
export class NovoUsuario implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  readonly sessao = inject(Sessao);

  /** /:id/editar. */
  readonly id = input<string>();

  readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, Validators.maxLength(200)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    senha: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    grupoId: ['', Validators.required],
  });
  readonly grupos = signal<GrupoResponse[]>([]);
  /** Permissões por grupo; só o proprietário consegue ler (GET /api/grupos/{id}). */
  private readonly permissoes = signal(new Map<string, string[]>());
  private readonly grupoId = toSignal(this.form.controls.grupoId.valueChanges, {
    initialValue: '',
  });
  readonly resumo = computed(() => {
    const permissoes = this.permissoes().get(this.grupoId());
    return permissoes ? resumoDasPermissoes(permissoes) : null;
  });
  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly erro = signal<string | null>(null);
  readonly salvando = signal(false);
  readonly mostrarSenha = signal(false);
  readonly copiada = signal(false);
  private salvo = false;

  async ngOnInit(): Promise<void> {
    await this.carregar();
  }

  async carregar(): Promise<void> {
    this.estado.set('carregando');
    try {
      await this.sessao.carregarPerfil();
      const id = this.id();
      if (id) {
        const usuario = await this.api.invoke(buscarUsuario, { id });
        this.form.controls.senha.disable();
        this.form.controls.grupoId.disable();
        this.form.reset({ nome: usuario.nome, email: usuario.email });
      } else {
        const grupos = (await this.api.invoke(listarGrupo)).filter((g) => !ehDoProprietario(g));
        this.grupos.set(grupos);
        if (this.sessao.pode('USUARIO_PERMISSOES_CONFIGURAR')) void this.carregarPermissoes(grupos);
      }
      this.estado.set('pronto');
    } catch {
      this.estado.set('erro');
    }
  }

  gerar(): void {
    this.form.controls.senha.setValue(gerarSenha());
    this.form.controls.senha.markAsDirty();
    this.mostrarSenha.set(true);
    this.copiada.set(false);
  }

  async copiar(): Promise<void> {
    await navigator.clipboard.writeText(this.form.controls.senha.value);
    this.copiada.set(true);
  }

  async salvar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.erro.set(null);
    this.salvando.set(true);
    const { nome, email, senha, grupoId } = this.form.getRawValue();
    const id = this.id();
    try {
      const usuario = id
        ? await this.api.invoke(alterarUsuario, { id, body: { nome: nome.trim(), email } })
        : await this.api.invoke(cadastrarUsuario, {
            body: { nome: nome.trim(), email, senha, grupoId },
          });
      this.salvo = true;
      this.avisos.open(id ? 'Usuário salvo.' : 'Usuário cadastrado.', undefined, {
        duration: 4000,
      });
      await this.router.navigate(['/configuracoes/usuarios', usuario.id]);
    } catch (erro) {
      const problema = lerProblema(erro);
      if (problema.codigo === 'email-ja-cadastrado') {
        this.form.controls.email.setErrors({ servidor: 'Este e-mail já está cadastrado.' });
      } else if (!aplicarErrosNoFormulario(this.form, problema.campos)) {
        this.erro.set(
          problema.status === 0 || problema.status >= 500
            ? ERRO_DE_REDE
            : (problema.detail ?? ERRO_DE_REDE),
        );
      }
    } finally {
      this.salvando.set(false);
    }
  }

  async podeSair(): Promise<boolean> {
    if (this.salvo || !this.form.dirty) return true;
    const resposta = await confirmar(this.dialog, {
      titulo: this.id() ? 'Sair sem salvar as alterações?' : 'Sair sem cadastrar o usuário?',
      consequencia: 'O que você preencheu será perdido.',
      rotuloConfirmar: 'Sair sem salvar',
    });
    return resposta === 'confirmar';
  }

  mensagem(campo: 'nome' | 'email' | 'senha' | 'grupoId'): string {
    const c = this.form.controls[campo];
    if (c.hasError('servidor')) return c.getError('servidor');
    if (c.hasError('required'))
      return {
        nome: 'Informe o nome.',
        email: 'Informe o e-mail.',
        senha: 'Informe a senha inicial.',
        grupoId: 'Escolha o grupo.',
      }[campo];
    if (c.hasError('email')) return 'Informe um e-mail válido.';
    if (c.hasError('minlength')) return 'Mínimo de 8 caracteres.';
    if (c.hasError('maxlength')) return 'Texto longo demais.';
    return '';
  }

  private async carregarPermissoes(grupos: GrupoResponse[]): Promise<void> {
    const detalhes = await Promise.all(
      grupos.map((g) => this.api.invoke(detalhar, { id: g.id }).catch(() => null)),
    );
    this.permissoes.set(
      new Map(detalhes.filter((d) => d !== null).map((d) => [d.id, d.permissoes])),
    );
  }
}
