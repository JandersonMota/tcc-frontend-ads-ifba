import { TestBed } from '@angular/core/testing';
import { CHAVE_TEMA, Tema } from './tema';

describe('Tema', () => {
  afterEach(() => {
    localStorage.removeItem(CHAVE_TEMA);
    document.documentElement.classList.remove('claro', 'escuro');
  });

  it('aplica a escolha no <html>, guarda e volta ao automático sem classe', () => {
    const tema = TestBed.inject(Tema);
    expect(tema.preferencia()).toBe('automatico');

    tema.escolher('escuro');
    expect(document.documentElement.classList.contains('escuro')).toBe(true);
    expect(localStorage.getItem(CHAVE_TEMA)).toBe('escuro');

    tema.escolher('claro');
    expect(document.documentElement.className).not.toContain('escuro');
    expect(document.documentElement.classList.contains('claro')).toBe(true);

    tema.escolher('automatico');
    expect(document.documentElement.classList.contains('claro')).toBe(false);
    expect(tema.preferencia()).toBe('automatico');
  });
});
