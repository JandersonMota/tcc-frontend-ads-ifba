import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { Sessao } from '../nucleo/sessao/sessao';

export interface DadosLimite {
  /** No plural e minúsculo: "clientes", "processos". */
  recurso: string;
  limite: number;
}

/**
 * Limite do plano (D02, docs/ux-ui/04 §9): explica o que continua liberado e as saídas reais.
 * Sem plano pago no MVP, então nada de "assinar" ou "fazer upgrade" (01 §5).
 */
@Component({
  selector: 'app-limite-do-plano',
  imports: [MatDialogModule, MatButtonModule, RouterLink],
  template: `
    <h2 mat-dialog-title>O plano chegou ao limite de {{ dados.recurso }}</h2>
    <mat-dialog-content>
      <p>
        O escritório já tem {{ dados.limite }} {{ dados.recurso }}, o máximo do plano. Consultar,
        editar, desativar e exportar continuam liberados.
      </p>
      <p>
        Para cadastrar outro, exclua um cadastro sem uso. Só a exclusão libera vaga; desativar não
        libera.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (proprietario) {
        <a mat-button routerLink="/configuracoes/dados" mat-dialog-close>Exportar os dados</a>
      }
      <button mat-flat-button mat-dialog-close cdkFocusInitial>Entendi</button>
    </mat-dialog-actions>
  `,
})
export class LimiteDoPlano {
  readonly dados = inject<DadosLimite>(MAT_DIALOG_DATA);
  /** Exportar é só do proprietário (T39). */
  readonly proprietario = inject(Sessao).perfil()?.proprietario ?? false;
}

export function avisarLimite(dialog: MatDialog, dados: DadosLimite): void {
  dialog.open(LimiteDoPlano, { data: dados, maxWidth: 480 });
}
