import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

/** Nome de um grupo novo ou renomeado. Devolve o nome digitado. */
@Component({
  selector: 'app-nome-do-grupo',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <h2 mat-dialog-title>{{ dados.titulo }}</h2>
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Nome do grupo</mat-label>
          <input matInput formControlName="nome" maxlength="50" cdkFocusInitial />
          <mat-error>Informe o nome do grupo.</mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit">{{ dados.rotulo }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
  `,
})
export class NomeDoGrupo {
  readonly dados = inject<{ titulo: string; rotulo: string; nome?: string }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<NomeDoGrupo, string>);
  readonly form = inject(NonNullableFormBuilder).group({
    nome: [this.dados.nome ?? '', [Validators.required, Validators.pattern(/\S/)]],
  });

  enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.ref.close(this.form.getRawValue().nome.trim());
  }
}
