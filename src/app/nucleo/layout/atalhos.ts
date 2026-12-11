import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';

/** "g" + tecla → seção (docs/ux-ui/06 §3). */
export const IR_PARA: Record<string, string> = {
  p: '/painel',
  c: '/clientes',
  a: '/atividades',
  f: '/financeiro',
};

/** Atalhos de teclado (D12, docs/ux-ui/06 §3): opcionais, nunca o único caminho. Abre com "?". */
@Component({
  selector: 'app-atalhos',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Atalhos de teclado</h2>
    <mat-dialog-content>
      <dl>
        <dt><kbd>/</kbd></dt>
        <dd>Buscar clientes e processos</dd>
        <dt><kbd>g</kbd> depois <kbd>p</kbd></dt>
        <dd>Ir para o Painel</dd>
        <dt><kbd>g</kbd> depois <kbd>c</kbd></dt>
        <dd>Ir para Clientes</dd>
        <dt><kbd>g</kbd> depois <kbd>a</kbd></dt>
        <dd>Ir para Atividades</dd>
        <dt><kbd>g</kbd> depois <kbd>f</kbd></dt>
        <dd>Ir para o Financeiro</dd>
        <dt><kbd>n</kbd></dt>
        <dd>"Novo…" da lista aberta</dd>
        <dt><kbd>?</kbd></dt>
        <dd>Mostrar estes atalhos</dd>
        <dt><kbd>Esc</kbd></dt>
        <dd>Fechar diálogo, menu ou painel</dd>
      </dl>
      <p class="dica">Os atalhos não funcionam enquanto você digita num campo.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Fechar</button>
    </mat-dialog-actions>
  `,
  styles: `
    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 8px 24px;
      margin: 0;
    }
    dt {
      color: var(--jd-texto-secundario);
    }
    dd {
      margin: 0;
    }
    kbd {
      display: inline-block;
      min-width: 1.5em;
      padding: 0 6px;
      border: 1px solid var(--jd-divisoria);
      border-radius: 4px;
      font: inherit;
      text-align: center;
      color: var(--jd-texto);
    }
    .dica {
      color: var(--jd-texto-secundario);
      font-size: 0.875rem;
    }
  `,
})
export class Atalhos {}
