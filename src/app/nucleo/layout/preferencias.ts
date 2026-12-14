import { Injectable, signal } from '@angular/core';

export type Tema = 'automatico' | 'claro' | 'escuro';
export type Tabelas = 'confortavel' | 'compacta';

/** Mesmas chaves do script no index.html, que aplica as escolhas antes do Angular (sem piscar). */
export const CHAVE_TEMA = 'juridora:tema';
export const CHAVE_TABELAS = 'juridora:tabelas';
export const CHAVE_ATALHOS = 'juridora:atalhos';

const lerTema = (): Tema => {
  const valor = localStorage.getItem(CHAVE_TEMA);
  return valor === 'claro' || valor === 'escuro' ? valor : 'automatico';
};

/**
 * Preferências de Meu perfil (docs/ux-ui/05-telas/notificacoes-e-perfil.md §2), aplicadas na hora
 * como classes no <html>:
 * - tema (03 §1): `.claro` ou `.escuro` fixam o color-scheme; sem classe, segue o sistema;
 * - tabelas (03 §2): `.compacta` aperta as linhas de todas as tabelas;
 * - atalhos (06 §3): os de uma tecla podem ser desligados (WCAG 2.1.4: quem usa comando de voz).
 * shortcut: guardadas por navegador, não por usuário; separar se houver queixa.
 */
@Injectable({ providedIn: 'root' })
export class Preferencias {
  readonly tema = signal<Tema>(lerTema());
  readonly tabelas = signal<Tabelas>(
    localStorage.getItem(CHAVE_TABELAS) === 'compacta' ? 'compacta' : 'confortavel',
  );
  readonly atalhos = signal(localStorage.getItem(CHAVE_ATALHOS) !== 'desligados');

  escolherTema(tema: Tema): void {
    localStorage.setItem(CHAVE_TEMA, tema);
    document.documentElement.classList.remove('claro', 'escuro');
    if (tema !== 'automatico') document.documentElement.classList.add(tema);
    this.tema.set(tema);
  }

  escolherTabelas(tabelas: Tabelas): void {
    localStorage.setItem(CHAVE_TABELAS, tabelas);
    document.documentElement.classList.toggle('compacta', tabelas === 'compacta');
    this.tabelas.set(tabelas);
  }

  escolherAtalhos(ligados: boolean): void {
    localStorage.setItem(CHAVE_ATALHOS, ligados ? 'ligados' : 'desligados');
    this.atalhos.set(ligados);
  }
}
