import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { GrupoResponse } from '../../api/models/grupo-response';
import { mudancaDePermissoes } from '../../compartilhado/permissoes';

export interface DadosTrocarGrupo {
  nome: string;
  grupoAtual: string;
  grupos: GrupoResponse[];
  /** Permissões por grupo; vazio quando quem troca não é o proprietário. */
  permissoes: Map<string, string[]>;
}

/** D11 – Trocar grupo do usuário: mostra o que a pessoa ganha e perde. Devolve o grupo escolhido. */
@Component({
  selector: 'app-trocar-grupo',
  imports: [FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Trocar o grupo de {{ dados.nome }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline">
        <mat-label>Novo grupo</mat-label>
        <mat-select [ngModel]="escolhido()" (ngModelChange)="escolhido.set($event)">
          @for (g of dados.grupos; track g.id) {
            <mat-option [value]="g.id">{{ g.nome }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <div aria-live="polite">
        @if (mudanca(); as m) {
          <p>
            <strong>Vai ganhar:</strong>
            {{ m.ganha.length ? m.ganha.join(' · ') : '—' }}
          </p>
          <p>
            <strong>Vai perder:</strong>
            {{ m.perde.length ? m.perde.join(' · ') : '—' }}
          </p>
        }
      </div>
      <p class="secundario">Vale a partir do próximo login de {{ dados.nome }}.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button
        mat-flat-button
        type="button"
        [disabled]="escolhido() === dados.grupoAtual"
        [mat-dialog-close]="escolhido()"
      >
        Trocar grupo
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    p {
      margin: 0 0 8px;
    }
    .secundario {
      color: var(--jd-texto-secundario);
    }
  `,
})
export class TrocarGrupo {
  readonly dados = inject<DadosTrocarGrupo>(MAT_DIALOG_DATA);
  readonly escolhido = signal(this.dados.grupoAtual);
  readonly mudanca = computed(() => {
    const antes = this.dados.permissoes.get(this.dados.grupoAtual);
    const depois = this.dados.permissoes.get(this.escolhido());
    if (!antes || !depois || this.escolhido() === this.dados.grupoAtual) return null;
    return mudancaDePermissoes(antes, depois);
  });
}
