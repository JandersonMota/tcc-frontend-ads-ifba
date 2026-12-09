import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Sessao } from '../sessao/sessao';

/**
 * Casca da área autenticada (docs/ux-ui/02 §2): cabeçalho com a marca, as seções e o menu do usuário.
 * shortcut: seções no cabeçalho em vez do menu lateral, e sem busca global e sino; trocar quando houver 4+ seções.
 */
@Component({
  selector: 'app-casca',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
  ],
  template: `
    <a class="pular" href="#conteudo">Pular para o conteúdo</a>
    <header class="cabecalho">
      <a class="marca" routerLink="/painel">Juridora</a>
      <nav aria-label="Seções">
        <a routerLink="/painel" routerLinkActive="ativa" ariaCurrentWhenActive="page">Painel</a>
        @if (sessao.pode('PROCESSO_VISUALIZAR')) {
          <a routerLink="/agenda" routerLinkActive="ativa" ariaCurrentWhenActive="page">Agenda</a>
        }
        @if (sessao.pode('ATIVIDADE_VISUALIZAR')) {
          <a routerLink="/atividades" routerLinkActive="ativa" ariaCurrentWhenActive="page"
            >Atividades</a
          >
        }
        @if (sessao.pode('CLIENTE_VISUALIZAR')) {
          <a routerLink="/clientes" routerLinkActive="ativa" ariaCurrentWhenActive="page"
            >Clientes</a
          >
        }
        @if (sessao.pode('PROCESSO_VISUALIZAR')) {
          <a routerLink="/processos" routerLinkActive="ativa" ariaCurrentWhenActive="page"
            >Processos</a
          >
        }
      </nav>
      <span class="espaco"></span>
      @if (sessao.perfil(); as perfil) {
        <button mat-button [matMenuTriggerFor]="menuUsuario" class="usuario">
          <mat-icon aria-hidden="true">account_circle</mat-icon>
          {{ perfil.nome }}
          <mat-icon aria-hidden="true" iconPositionEnd>arrow_drop_down</mat-icon>
        </button>
        <mat-menu #menuUsuario="matMenu" xPosition="before">
          <p class="email" mat-menu-item disabled>{{ perfil.email }}</p>
          <button mat-menu-item (click)="sessao.sair()">
            <mat-icon aria-hidden="true">logout</mat-icon>
            Sair
          </button>
        </mat-menu>
      }
    </header>
    <main id="conteudo" tabindex="-1">
      <router-outlet />
    </main>
  `,
  styles: `
    .cabecalho {
      position: sticky;
      top: 0;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 56px;
      padding: 0 16px;
      background: var(--jd-superficie);
      border-bottom: 1px solid var(--jd-divisoria);
    }
    .marca {
      font-size: 1.25rem;
      font-weight: 600;
      text-decoration: none;
    }
    nav {
      display: flex;
      gap: 4px;
      margin-left: 16px;
    }
    nav a {
      padding: 8px 12px;
      border-radius: 8px;
      color: var(--jd-texto-secundario);
      text-decoration: none;
    }
    nav a:hover {
      background: var(--jd-fundo);
    }
    nav a.ativa {
      color: var(--jd-primaria);
      font-weight: 600;
      background: var(--jd-info-fundo);
    }
    .espaco {
      flex: 1;
    }
    .usuario {
      color: var(--jd-texto);
    }
    .email {
      font-size: 0.875rem;
    }
    .pular {
      position: absolute;
      left: 8px;
      top: -48px;
      z-index: 3;
      padding: 8px 16px;
      background: var(--jd-superficie);
    }
    .pular:focus {
      top: 8px;
    }
    main {
      display: block;
      max-width: 1200px;
      margin: 0 auto;
      padding: 24px 16px 48px;
      outline: none;
    }
  `,
})
export class Casca {
  readonly sessao = inject(Sessao);

  constructor() {
    // Sem perfil, o cabeçalho só não mostra o nome; cada tela trata o próprio erro.
    this.sessao.carregarPerfil().catch(() => undefined);
  }
}
