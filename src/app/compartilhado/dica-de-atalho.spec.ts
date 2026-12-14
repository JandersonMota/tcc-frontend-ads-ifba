import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { CHAVE_ATALHOS, Preferencias } from '../nucleo/layout/preferencias';
import { DicaDeAtalho } from './dica-de-atalho';

@Component({
  imports: [DicaDeAtalho],
  template: `<button data-atalho="n">Novo cliente</button>`,
})
class Tela {}

describe('DicaDeAtalho', () => {
  afterEach(() => localStorage.removeItem(CHAVE_ATALHOS));

  it('mostra "Atalho: N" só com os atalhos ligados', () => {
    const tela = TestBed.createComponent(Tela);
    tela.detectChanges();
    const botao = tela.debugElement.query(By.css('button'));
    const dica = botao.injector.get(MatTooltip);
    expect(dica.message).toBe('Atalho: N');
    expect(dica.disabled).toBe(false);
    expect(botao.nativeElement.getAttribute('aria-keyshortcuts')).toBe('n');

    TestBed.inject(Preferencias).escolherAtalhos(false);
    tela.detectChanges();
    expect(dica.disabled).toBe(true);
    expect(botao.nativeElement.hasAttribute('aria-keyshortcuts')).toBe(false);
  });
});
