import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../api/api';
import { consultarEscritorio } from '../api/fn/escritorio/consultar-escritorio';
import { permissoesPorArea } from '../compartilhado/permissoes';
import { Atalhos } from '../nucleo/layout/atalhos';
import { Preferencias } from '../nucleo/layout/preferencias';
import { Sessao } from '../nucleo/sessao/sessao';

/**
 * Meu perfil (T32, docs/ux-ui/05-telas/notificacoes-e-perfil.md §2): quem sou e o que posso fazer.
 * shortcut: sem as preferências de tema e densidade das tabelas; entram junto com o tema escuro.
 */
@Component({
  selector: 'app-perfil',
  imports: [MatButtonModule, MatButtonToggleModule, MatIconModule],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil {
  readonly preferencias = inject(Preferencias);
  readonly sessao = inject(Sessao);
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  readonly escritorio = signal<string | null>(null);
  readonly erro = signal(false);
  readonly permissoesPorArea = permissoesPorArea;

  constructor() {
    void this.carregar();
  }

  verAtalhos(): void {
    this.dialog.open(Atalhos, { maxWidth: 480 });
  }

  async carregar(): Promise<void> {
    this.erro.set(false);
    try {
      await this.sessao.carregarPerfil();
    } catch {
      this.erro.set(true);
      return;
    }
    // O nome do escritório é só contexto: sem ele, a tela continua útil.
    this.api
      .invoke(consultarEscritorio)
      .then((e) => this.escritorio.set(e.nome))
      .catch(() => undefined);
  }
}
