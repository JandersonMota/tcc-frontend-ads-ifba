import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { NaoLidas } from '../../notificacoes/nao-lidas';
import { Sessao } from '../sessao/sessao';
import { BuscaGlobal } from './busca-global';

/**
 * Casca da área autenticada (docs/ux-ui/02 §2): cabeçalho com a marca, as seções, o sino e o menu do usuário.
 * shortcut: seções no cabeçalho em vez do menu lateral; trocar quando houver 4+ seções.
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
    BuscaGlobal,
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
        @if (sessao.pode('FINANCEIRO_VISUALIZAR')) {
          <a routerLink="/financeiro" routerLinkActive="ativa" ariaCurrentWhenActive="page"
            >Financeiro</a
          >
        }
      </nav>
      <span class="espaco"></span>
      @if (sessao.pode('CLIENTE_VISUALIZAR') || sessao.pode('PROCESSO_VISUALIZAR')) {
        <app-busca-global />
      }
      <a
        mat-icon-button
        class="sino"
        routerLink="/notificacoes"
        [attr.aria-label]="
          naoLidas.total() ? 'Notificações, ' + naoLidas.total() + ' não lidas' : 'Notificações'
        "
      >
        <mat-icon aria-hidden="true">{{
          naoLidas.total() ? 'notifications_active' : 'notifications_none'
        }}</mat-icon>
        @if (naoLidas.total()) {
          <span class="contagem" aria-hidden="true">{{
            naoLidas.total() > 99 ? '99+' : naoLidas.total()
          }}</span>
        }
      </a>
      @if (sessao.perfil(); as perfil) {
        <button mat-button [matMenuTriggerFor]="menuUsuario" class="usuario">
          <mat-icon aria-hidden="true">account_circle</mat-icon>
          {{ perfil.nome }}
          <mat-icon aria-hidden="true" iconPositionEnd>arrow_drop_down</mat-icon>
        </button>
        <mat-menu #menuUsuario="matMenu" xPosition="before">
          <p class="email" mat-menu-item disabled>{{ perfil.email }}</p>
          <a mat-menu-item routerLink="/perfil">
            <mat-icon aria-hidden="true">person</mat-icon>
            Meu perfil
          </a>
          <a mat-menu-item routerLink="/configuracoes/escritorio">
            <mat-icon aria-hidden="true">business</mat-icon>
            Escritório
          </a>
          @if (sessao.pode('USUARIO_VISUALIZAR')) {
            <a mat-menu-item routerLink="/configuracoes/usuarios">
              <mat-icon aria-hidden="true">group</mat-icon>
              Usuários
            </a>
          }
          @if (sessao.pode('USUARIO_GERENCIAR')) {
            <a mat-menu-item routerLink="/configuracoes/grupos">
              <mat-icon aria-hidden="true">admin_panel_settings</mat-icon>
              Grupos e permissões
            </a>
          }
          @if (sessao.pode('ATIVIDADE_VISUALIZAR')) {
            <a mat-menu-item routerLink="/configuracoes/equipes">
              <mat-icon aria-hidden="true">groups</mat-icon>
              Equipes
            </a>
          }
          @if (sessao.pode('FINANCEIRO_VISUALIZAR')) {
            <a mat-menu-item routerLink="/configuracoes/financeiro">
              <mat-icon aria-hidden="true">sell</mat-icon>
              Categorias e centros de custo
            </a>
          }
          @if (sessao.pode('AUDITORIA_VISUALIZAR')) {
            <a mat-menu-item routerLink="/configuracoes/auditoria">
              <mat-icon aria-hidden="true">history</mat-icon>
              Auditoria
            </a>
          }
          @if (sessao.perfil()?.proprietario) {
            <a mat-menu-item routerLink="/configuracoes/dados">
              <mat-icon aria-hidden="true">cloud_download</mat-icon>
              Dados do escritório
            </a>
          }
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
    .sino {
      position: relative;
      color: var(--jd-texto);
    }
    .contagem {
      position: absolute;
      top: 4px;
      right: 2px;
      min-width: 18px;
      padding: 0 4px;
      border-radius: 9px;
      background: var(--jd-erro);
      color: #fff;
      font-size: 0.6875rem;
      font-weight: 600;
      line-height: 18px;
      text-align: center;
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
  readonly naoLidas = inject(NaoLidas);

  constructor() {
    // A contagem do sino se atualiza a cada navegação (sem polling).
    void this.naoLidas.atualizar();
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.naoLidas.atualizar());
    // Sem perfil, o cabeçalho só não mostra o nome; cada tela trata o próprio erro.
    this.sessao.carregarPerfil().catch(() => undefined);
  }
}
