import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

/** Rota inexistente ou seção ainda não construída: diz isso e oferece a saída. */
@Component({
  selector: 'app-nao-encontrada',
  imports: [MatButtonModule, RouterLink],
  template: `
    <h1>Página não encontrada</h1>
    <p>O endereço não existe ou esta seção ainda não está disponível.</p>
    <a mat-flat-button routerLink="/painel">Voltar ao painel</a>
  `,
})
export class NaoEncontrada {}
