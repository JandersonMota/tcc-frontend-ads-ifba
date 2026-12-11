import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Raiz da aplicação: cada rota desenha a própria tela (a casca com menu vem com o painel). */
@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {}
