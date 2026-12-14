import { Directive, effect, HostAttributeToken, inject } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';
import { Preferencias } from '../nucleo/layout/preferencias';

/**
 * Mostra o atalho junto da ação (docs/ux-ui/06 §3, reconhecer em vez de lembrar): tooltip
 * "Atalho: N" e aria-keyshortcuts no elemento marcado com data-atalho, só com os atalhos ligados.
 */
@Directive({
  selector: '[data-atalho]',
  hostDirectives: [MatTooltip],
  host: { '[attr.aria-keyshortcuts]': 'preferencias.atalhos() ? tecla : null' },
})
export class DicaDeAtalho {
  readonly preferencias = inject(Preferencias);
  readonly tecla = inject(new HostAttributeToken('data-atalho'));

  constructor() {
    const dica = inject(MatTooltip);
    dica.message = `Atalho: ${this.tecla.toUpperCase()}`;
    effect(() => (dica.disabled = !this.preferencias.atalhos()));
  }
}
