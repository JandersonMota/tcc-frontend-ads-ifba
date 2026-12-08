import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Sessao } from '../../nucleo/sessao/sessao';
import { CriarConta } from './criar-conta';

describe('CriarConta', () => {
  let http: HttpTestingController;

  async function criar() {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CriarConta],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CriarConta);
    await fixture.whenStable();
    fixture.componentInstance.form.setValue({
      nomeEscritorio: 'Silva & Associados',
      nome: 'Helena Silva',
      email: 'helena@silva.adv.br',
      senha: 'senha-forte-123',
    });
    return fixture;
  }

  afterEach(() => http.verify());

  it('cria a conta e já entra, sem pedir as credenciais de novo', async () => {
    const fixture = await criar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    const envio = fixture.componentInstance.enviar();
    http
      .expectOne('/api/autenticacao/cadastro')
      .flush({ escritorioId: 'e1', usuarioId: 'u1' }, { status: 201, statusText: 'Created' });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r));
    const login = http.expectOne('/api/autenticacao/login');
    expect(login.request.body).toEqual({ email: 'helena@silva.adv.br', senha: 'senha-forte-123' });
    login.flush({ token: 't1', tipo: 'Bearer', expiraEm: 900 });
    await envio;

    expect(TestBed.inject(Sessao).token()).toBe('t1');
    expect(navegar).toHaveBeenCalledWith('/painel');
  });

  it('e-mail já cadastrado aparece no campo e-mail', async () => {
    const fixture = await criar();

    const envio = fixture.componentInstance.enviar();
    http
      .expectOne('/api/autenticacao/cadastro')
      .flush({ type: '/problemas/email-ja-cadastrado' }, { status: 409, statusText: 'Conflict' });
    await envio;

    expect(fixture.componentInstance.erro('email')).toBe('Este e-mail já está em uso no Juridora.');
  });

  it('mostra no campo o erro de validação que a API devolveu', async () => {
    const fixture = await criar();

    const envio = fixture.componentInstance.enviar();
    http.expectOne('/api/autenticacao/cadastro').flush(
      {
        type: '/problemas/dados-invalidos',
        campos: [{ campo: 'nome', mensagem: 'O nome deve ter até 200 caracteres.' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await envio;

    expect(fixture.componentInstance.erro('nome')).toBe('O nome deve ter até 200 caracteres.');
  });
});
