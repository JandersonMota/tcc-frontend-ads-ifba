import { Injectable, inject, signal } from '@angular/core';
import { Api } from '../api/api';
import { contarNaoLidas } from '../api/fn/notificacoes/contar-nao-lidas';

/** Contagem de não lidas do sino, atualizada pela casca a cada navegação e pela central ao ler. */
@Injectable({ providedIn: 'root' })
export class NaoLidas {
  private readonly api = inject(Api);
  readonly total = signal(0);

  async atualizar(): Promise<void> {
    try {
      this.total.set((await this.api.invoke(contarNaoLidas, {})).naoLidas);
    } catch {
      // O sino só deixa de contar; a central mostra o próprio erro.
    }
  }
}
