import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

export interface DadosConfirmacao {
  titulo: string;
  consequencia: string;
  /** Verbo + objeto: "Excluir cliente". */
  rotuloConfirmar: string;
  /** Saída mais segura oferecida no próprio diálogo (ex.: desativar em vez de excluir). */
  alternativa?: { texto: string; rotulo: string };
}

export type RespostaConfirmacao = 'confirmar' | 'alternativa' | undefined;

/** Diálogo de ação destrutiva (docs/ux-ui/04 §4): nomeia o objeto e a consequência; o foco começa em Cancelar. */
@Component({
  selector: 'app-confirmacao',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ dados.titulo }}</h2>
    <mat-dialog-content>
      <p>{{ dados.consequencia }}</p>
      @if (dados.alternativa; as alternativa) {
        <p>{{ alternativa.texto }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      @if (dados.alternativa; as alternativa) {
        <button mat-stroked-button mat-dialog-close="alternativa">{{ alternativa.rotulo }}</button>
      }
      <button mat-flat-button class="destrutivo" mat-dialog-close="confirmar">
        {{ dados.rotuloConfirmar }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .destrutivo {
      --mat-button-filled-container-color: var(--jd-erro);
      --mat-button-filled-label-text-color: var(--jd-sobre-cor);
    }
  `,
})
export class Confirmacao {
  readonly dados = inject<DadosConfirmacao>(MAT_DIALOG_DATA);
}

export function confirmar(
  dialog: MatDialog,
  dados: DadosConfirmacao,
): Promise<RespostaConfirmacao> {
  return firstValueFrom(
    dialog
      .open<Confirmacao, DadosConfirmacao, RespostaConfirmacao>(Confirmacao, {
        data: dados,
        maxWidth: 480,
        role: 'alertdialog',
      })
      .afterClosed(),
  );
}
