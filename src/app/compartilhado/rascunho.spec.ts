import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Sessao } from '../nucleo/sessao/sessao';
import { rascunho } from './rascunho';

describe('rascunho', () => {
  const avisos = { open: vi.fn() };

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: MatSnackBar, useValue: avisos },
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  const criar = (controle: FormControl<string>) =>
    TestBed.runInInjectionContext(() => rascunho(controle, 'comentario'));

  it('guarda depois de 2 s de pausa, restaura com aviso e limpa ao salvar', async () => {
    vi.useFakeTimers();
    const antes = new FormControl('', { nonNullable: true });
    const guardado = criar(antes);
    antes.setValue('Petição quase pronta');
    antes.markAsDirty();
    await vi.advanceTimersByTimeAsync(1999);
    expect(guardado.salvo()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(guardado.salvo()).toBe(true);

    // Depois de um novo login, a mesma tela recria o campo vazio.
    const depois = new FormControl('', { nonNullable: true });
    expect(criar(depois).restaurar()).toBe(true);
    expect(depois.value).toBe('Petição quase pronta');
    expect(avisos.open).toHaveBeenCalledWith(
      'Recuperamos o texto que você estava digitando.',
      undefined,
      { duration: 5000 },
    );

    guardado.limpar();
    expect(criar(new FormControl('', { nonNullable: true })).restaurar()).toBe(false);
  });

  it('não guarda o valor que veio do servidor sem a pessoa mexer', async () => {
    vi.useFakeTimers();
    const controle = new FormControl('', { nonNullable: true });
    const guardado = criar(controle);
    controle.setValue('texto carregado');
    await vi.advanceTimersByTimeAsync(2000);
    expect(guardado.salvo()).toBe(false);
  });

  it('Sair apaga os rascunhos', async () => {
    sessionStorage.setItem('rascunho:u1:/atividades/a1:comentario', '"oi"');
    sessionStorage.setItem('outra-coisa', '1');
    const sessao = TestBed.inject(Sessao);
    vi.spyOn(sessao, 'encerrar').mockImplementation(() => undefined);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const sair = sessao.sair();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url.endsWith('/sair'))
      .flush(null, { status: 204, statusText: 'No Content' });
    await sair;
    expect(sessionStorage.getItem('rascunho:u1:/atividades/a1:comentario')).toBeNull();
    expect(sessionStorage.getItem('outra-coisa')).toBe('1');
  });
});
