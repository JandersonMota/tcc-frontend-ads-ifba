import { TestBed } from '@angular/core/testing';
import { CHAVE_ATALHOS, CHAVE_TABELAS, CHAVE_TEMA, Preferencias } from './preferencias';

describe('Preferencias', () => {
  const html = document.documentElement.classList;
  afterEach(() => {
    localStorage.removeItem(CHAVE_TEMA);
    localStorage.removeItem(CHAVE_TABELAS);
    localStorage.removeItem(CHAVE_ATALHOS);
    html.remove('claro', 'escuro', 'compacta');
  });

  it('aplica o tema no <html>, guarda e volta ao automático sem classe', () => {
    const preferencias = TestBed.inject(Preferencias);
    expect(preferencias.tema()).toBe('automatico');

    preferencias.escolherTema('escuro');
    expect(html.contains('escuro')).toBe(true);
    expect(localStorage.getItem(CHAVE_TEMA)).toBe('escuro');

    preferencias.escolherTema('claro');
    expect(html.contains('escuro')).toBe(false);
    expect(html.contains('claro')).toBe(true);

    preferencias.escolherTema('automatico');
    expect(html.contains('claro')).toBe(false);
  });

  it('liga e desliga as tabelas compactas', () => {
    const preferencias = TestBed.inject(Preferencias);
    expect(preferencias.tabelas()).toBe('confortavel');
    preferencias.escolherTabelas('compacta');
    expect(html.contains('compacta')).toBe(true);
    expect(localStorage.getItem(CHAVE_TABELAS)).toBe('compacta');
    preferencias.escolherTabelas('confortavel');
    expect(html.contains('compacta')).toBe(false);
  });

  it('atalhos começam ligados e a escolha fica guardada', () => {
    const preferencias = TestBed.inject(Preferencias);
    expect(preferencias.atalhos()).toBe(true);
    preferencias.escolherAtalhos(false);
    expect(preferencias.atalhos()).toBe(false);
    expect(localStorage.getItem(CHAVE_ATALHOS)).toBe('desligados');
  });
});
