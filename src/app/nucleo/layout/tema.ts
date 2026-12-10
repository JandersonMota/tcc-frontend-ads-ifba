import { Injectable, signal } from '@angular/core';

export type Preferencia = 'automatico' | 'claro' | 'escuro';

/** Mesma chave do script no index.html, que aplica o tema antes do Angular (sem piscar claro). */
export const CHAVE_TEMA = 'juridora:tema';

const ler = (): Preferencia => {
  const valor = localStorage.getItem(CHAVE_TEMA);
  return valor === 'claro' || valor === 'escuro' ? valor : 'automatico';
};

/**
 * Tema claro, escuro ou automático (docs/ux-ui/03 §1): uma classe no <html> fixa o color-scheme,
 * e os tokens em light-dark() seguem. Automático = sem classe, segue o sistema.
 * shortcut: a preferência vale para o navegador, não por usuário; separar se houver queixa.
 */
@Injectable({ providedIn: 'root' })
export class Tema {
  readonly preferencia = signal<Preferencia>(ler());

  escolher(preferencia: Preferencia): void {
    localStorage.setItem(CHAVE_TEMA, preferencia);
    document.documentElement.classList.remove('claro', 'escuro');
    if (preferencia !== 'automatico') document.documentElement.classList.add(preferencia);
    this.preferencia.set(preferencia);
  }
}
