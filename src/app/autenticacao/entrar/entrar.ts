import {
  Component,
  DestroyRef,
  ElementRef,
  Pipe,
  PipeTransform,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { entrar } from '../../api/fn/autenticacao/entrar';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

/** Segundos → "m:ss", para a contagem do bloqueio por tentativas. */
@Pipe({ name: 'contagem' })
export class ContagemPipe implements PipeTransform {
  transform(segundos: number): string {
    return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
  }
}

/** Tela de login (HU06), especificada em docs/ux-ui/05-telas/autenticacao.md §2. */
@Component({
  selector: 'app-entrar',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    ContagemPipe,
  ],
  templateUrl: './entrar.html',
  styleUrl: '../autenticacao.scss',
})
export class Entrar {
  private readonly api = inject(Api);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly campoSenha = viewChild.required<ElementRef<HTMLInputElement>>('campoSenha');

  /** Rota de origem (?voltar=), para continuar de onde a pessoa estava. */
  readonly voltar = input<string>();
  /** Por que a pessoa chegou aqui (?motivo=), explicado sem parecer erro. */
  readonly motivo = input<string>();
  readonly motivos: Record<string, string> = {
    'sessao-expirada': 'Sua sessão terminou. Entre de novo para continuar de onde parou.',
    saiu: 'Você saiu do Juridora.',
  };

  readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', Validators.required],
  });
  readonly senhaVisivel = signal(false);
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);
  /** Segundos de espera depois de 5 tentativas erradas (429). */
  readonly aguardar = signal(0);
  private relogio?: ReturnType<typeof setInterval>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.relogio));
  }

  async enviar(): Promise<void> {
    if (this.enviando() || this.aguardar() > 0) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.elemento.nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }

    this.enviando.set(true);
    this.aviso.set(null);
    try {
      this.sessao.iniciar(await this.api.invoke(entrar, { body: this.form.getRawValue() }));
      await this.router.navigateByUrl(destinoSeguro(this.voltar()));
    } catch (erro) {
      this.tratarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  private tratarErro(erro: unknown): void {
    const problema = lerProblema(erro);
    if (problema.status === 401) {
      // Mensagem genérica por segurança: não diz se o e-mail existe (nem se está desativado).
      this.aviso.set('E-mail ou senha incorretos.');
      this.form.controls.senha.reset();
      this.campoSenha().nativeElement.focus();
    } else if (problema.status === 429) {
      const segundos = problema.aguardarSegundos ?? 15 * 60;
      const minutos = Math.ceil(segundos / 60);
      this.aviso.set(
        `Muitas tentativas. Por segurança, aguarde ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} e tente de novo.`,
      );
      this.iniciarEspera(segundos);
    } else {
      this.aviso.set(
        problema.status === 0 || problema.status >= 500
          ? ERRO_DE_REDE
          : (problema.detail ?? ERRO_DE_REDE),
      );
    }
  }

  private iniciarEspera(segundos: number): void {
    clearInterval(this.relogio);
    this.aguardar.set(segundos);
    this.relogio = setInterval(() => {
      this.aguardar.update((s) => s - 1);
      if (this.aguardar() <= 0) {
        clearInterval(this.relogio);
        this.aviso.set(null);
      }
    }, 1000);
  }
}

/** Só aceita caminhos internos ("/..."), nunca outro site ("//site", "/\site" ou "https://..."). */
export function destinoSeguro(voltar?: string): string {
  return voltar && /^\/(?![/\\])/.test(voltar) ? voltar : '/painel';
}
