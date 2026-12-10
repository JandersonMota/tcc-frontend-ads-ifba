import { DestroyRef, inject, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { debounceTime } from 'rxjs';
import { PREFIXO_RASCUNHO, Sessao } from '../nucleo/sessao/sessao';

export interface Rascunho {
  /** "rascunho salvo ✓" perto do campo. */
  readonly salvo: () => boolean;
  /** Põe o texto guardado no formulário; devolve se havia algum. */
  restaurar(avisar?: boolean): boolean;
  /** Depois de salvar com sucesso, ou ao descartar de propósito. */
  limpar(): void;
}

/**
 * Rascunho de texto longo (docs/ux-ui/04 §7): guarda o valor no sessionStorage a cada 2 s de
 * pausa, por usuário + rota + nome, para sobreviver ao fim da sessão. Chame num inicializador de
 * campo; restaure quando o formulário já tiver os dados do servidor.
 * shortcut: função em vez da diretiva jdRascunho de 09 §2; serve a FormGroup e FormControl sem
 * mexer no template.
 */
export function rascunho(controle: AbstractControl, nome: string): Rascunho {
  const sessao = inject(Sessao);
  const router = inject(Router);
  const avisos = inject(MatSnackBar);
  const salvo = signal(false);
  // Calculada na hora: no construtor, router.url ainda pode ser o da tela anterior.
  const chave = () =>
    `${PREFIXO_RASCUNHO}${sessao.usuarioId()}:${router.url.split(/[?#]/)[0]}:${nome}`;

  const inscricao = controle.valueChanges.pipe(debounceTime(2000)).subscribe(() => {
    if (!controle.dirty) return;
    sessionStorage.setItem(chave(), JSON.stringify(controle.getRawValue()));
    salvo.set(true);
  });
  inject(DestroyRef).onDestroy(() => inscricao.unsubscribe());

  return {
    salvo,
    restaurar(avisar = true) {
      const texto = sessionStorage.getItem(chave());
      if (!texto) return false;
      controle.patchValue(JSON.parse(texto));
      controle.markAsDirty();
      if (avisar)
        avisos.open('Recuperamos o texto que você estava digitando.', undefined, {
          duration: 5000,
        });
      return true;
    },
    limpar() {
      sessionStorage.removeItem(chave());
      salvo.set(false);
    },
  };
}
