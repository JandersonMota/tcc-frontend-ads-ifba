import { Component, ElementRef, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { cadastrarEscritorio } from '../../api/fn/autenticacao/cadastrar-escritorio';
import { entrar } from '../../api/fn/autenticacao/entrar';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

type Campo = 'nomeEscritorio' | 'nome' | 'email' | 'senha';

// Limites iguais aos do CadastrarEscritorioRequest no backend.
const OBRIGATORIO: Record<Campo, string> = {
  nomeEscritorio: 'Informe o nome do escritório.',
  nome: 'Informe o seu nome.',
  email: 'Informe o seu e-mail.',
  senha: 'Crie uma senha.',
};

/** Cadastro do escritório (HU05), especificado em docs/ux-ui/05-telas/autenticacao.md §1. */
@Component({
  selector: 'app-criar-conta',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './criar-conta.html',
  styleUrl: '../autenticacao.scss',
})
export class CriarConta {
  private readonly api = inject(Api);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly form = inject(NonNullableFormBuilder).group({
    nomeEscritorio: ['', [Validators.required, Validators.maxLength(200)]],
    nome: ['', [Validators.required, Validators.maxLength(200)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    senha: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });
  readonly senhaVisivel = signal(false);
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);

  erro(campo: Campo): string {
    const erros = this.form.controls[campo].errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['jaCadastrado']) return 'Este e-mail já está em uso no Juridora.';
    if (erros['required']) return OBRIGATORIO[campo];
    if (erros['email']) return 'Informe um e-mail válido, como nome@escritorio.adv.br.';
    if (erros['minlength']) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    return '';
  }

  async enviar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focarPrimeiroInvalido();
      return;
    }

    this.enviando.set(true);
    this.aviso.set(null);
    const dados = this.form.getRawValue();
    try {
      await this.api.invoke(cadastrarEscritorio, { body: dados });
    } catch (erro) {
      this.tratarErro(erro);
      this.enviando.set(false);
      return;
    }

    // Conta criada: entra direto, sem pedir as mesmas credenciais de novo.
    try {
      const login = await this.api.invoke(entrar, {
        body: { email: dados.email, senha: dados.senha },
      });
      this.sessao.iniciar(login);
      await this.router.navigateByUrl('/painel');
    } catch {
      await this.router.navigateByUrl('/entrar');
    } finally {
      this.enviando.set(false);
    }
  }

  private tratarErro(erro: unknown): void {
    const problema = lerProblema(erro);
    if (problema.codigo === 'email-ja-cadastrado') {
      this.marcar('email', { jaCadastrado: true });
    } else if (problema.codigo === 'dados-invalidos' && problema.campos.length) {
      for (const { campo, mensagem } of problema.campos) {
        if (campo in this.form.controls) this.marcar(campo as Campo, { servidor: mensagem });
      }
      this.focarPrimeiroInvalido();
    } else {
      this.aviso.set(
        problema.status === 0 || problema.status >= 500
          ? ERRO_DE_REDE
          : (problema.detail ?? ERRO_DE_REDE),
      );
    }
  }

  private marcar(campo: Campo, erros: Record<string, unknown>): void {
    const controle = this.form.controls[campo];
    controle.setErrors(erros);
    controle.markAsTouched();
    this.focarPrimeiroInvalido();
  }

  private focarPrimeiroInvalido(): void {
    this.elemento.nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
  }
}
