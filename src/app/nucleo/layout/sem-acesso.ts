import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

/** T06: aberta pelo permissaoGuard quando a seção pede uma permissão que a pessoa não tem. */
@Component({
  selector: 'app-sem-acesso',
  imports: [MatButtonModule, MatIconModule, RouterLink],
  template: `
    <mat-icon aria-hidden="true">lock</mat-icon>
    <h1>Você não tem acesso a esta página</h1>
    <p>Fale com o proprietário do escritório para pedir acesso.</p>
    <div class="acoes">
      <a mat-flat-button routerLink="/painel">Voltar ao painel</a>
      <a mat-button routerLink="/perfil">Ver o que posso fazer</a>
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding: 48px 16px;
      text-align: center;
    }
    mat-icon {
      width: 48px;
      height: 48px;
      font-size: 48px;
      color: var(--jd-texto-secundario);
    }
    h1 {
      margin: 8px 0;
      font-size: 1.5rem;
      font-weight: 600;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      margin-top: 16px;
    }
  `,
})
export class SemAcesso {}
