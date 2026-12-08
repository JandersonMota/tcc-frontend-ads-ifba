import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { Api } from '../api/api';
import { sair } from '../api/fn/autenticacao/sair';
import { Sessao } from '../nucleo/sessao/sessao';

// shortcut: só o destino do login; troque pela tela de docs/ux-ui/05-telas/painel.md.
@Component({
  selector: 'app-painel',
  imports: [MatButtonModule],
  template: `
    <main style="padding: 32px 16px">
      <h1>Painel</h1>
      <p>Você entrou no Juridora. O painel ainda está em construção.</p>
      <button mat-stroked-button type="button" (click)="sair()">Sair</button>
    </main>
  `,
})
export class Painel {
  private readonly api = inject(Api);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);

  async sair(): Promise<void> {
    await this.api.invoke(sair).catch(() => undefined); // sair localmente mesmo sem resposta da API
    this.sessao.encerrar();
    await this.router.navigate(['/entrar'], { queryParams: { motivo: 'saiu' } });
  }
}
