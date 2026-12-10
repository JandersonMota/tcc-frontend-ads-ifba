import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter } from '@angular/router';
import { TituloDaPagina } from './titulo';

@Component({ template: '' })
class Vazia {}

describe('TituloDaPagina', () => {
  it('põe o nome do registro e o mantém só no mesmo caminho', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'clientes/:id', title: 'Cliente · Juridora', component: Vazia },
          { path: 'painel', title: 'Painel · Juridora', component: Vazia },
        ]),
        { provide: TitleStrategy, useExisting: TituloDaPagina },
      ],
    });
    const router = TestBed.inject(Router);
    const title = TestBed.inject(Title);

    await router.navigateByUrl('/clientes/c1');
    expect(title.getTitle()).toBe('Cliente · Juridora');
    TestBed.inject(TituloDaPagina).nomear('Ana Souza', 'Clientes');
    expect(title.getTitle()).toBe('Ana Souza · Clientes · Juridora');

    await router.navigateByUrl('/clientes/c1?aba=processos');
    expect(title.getTitle()).toBe('Ana Souza · Clientes · Juridora');

    await router.navigateByUrl('/painel');
    expect(title.getTitle()).toBe('Painel · Juridora');
    await router.navigateByUrl('/clientes/c2');
    expect(title.getTitle()).toBe('Cliente · Juridora');
  });
});
