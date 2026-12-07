import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Entrar, destinoSeguro } from './entrar';

describe('Entrar', () => {
  let http: HttpTestingController;

  async function criar() {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Entrar],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Entrar);
    await fixture.whenStable();
    return fixture;
  }

  function preencher(entrar: Entrar) {
    entrar.form.setValue({ email: 'helena@silva.adv.br', senha: 'senha-forte-123' });
  }

  afterEach(() => http.verify());

  it('não envia o formulário vazio e mostra o que falta', async () => {
    const fixture = await criar();
    await fixture.componentInstance.enviar();
    fixture.detectChanges();

    http.expectNone('/api/autenticacao/login');
    expect(fixture.nativeElement.textContent).toContain('Informe o seu e-mail.');
  });

  it('entra, guarda a sessão e vai para o painel', async () => {
    const fixture = await criar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    preencher(fixture.componentInstance);

    const envio = fixture.componentInstance.enviar();
    const requisicao = http.expectOne('/api/autenticacao/login');
    expect(requisicao.request.body).toEqual({
      email: 'helena@silva.adv.br',
      senha: 'senha-forte-123',
    });
    requisicao.flush({ token: 't1', tipo: 'Bearer', expiraEm: 900 });
    await envio;

    expect(TestBed.inject(Sessao).token()).toBe('t1');
    expect(navegar).toHaveBeenCalledWith('/painel');
  });

  it('com credenciais erradas, avisa sem dizer qual errou e limpa só a senha', async () => {
    const fixture = await criar();
    preencher(fixture.componentInstance);

    const envio = fixture.componentInstance.enviar();
    http
      .expectOne('/api/autenticacao/login')
      .flush(
        { type: '/problemas/credenciais-invalidas' },
        { status: 401, statusText: 'Unauthorized' },
      );
    await envio;

    expect(fixture.componentInstance.aviso()).toBe('E-mail ou senha incorretos.');
    expect(fixture.componentInstance.form.getRawValue()).toEqual({
      email: 'helena@silva.adv.br',
      senha: '',
    });
  });

  it('depois de muitas tentativas, pede para aguardar o tempo do Retry-After', async () => {
    const fixture = await criar();
    preencher(fixture.componentInstance);

    const envio = fixture.componentInstance.enviar();
    http
      .expectOne('/api/autenticacao/login')
      .flush(
        { type: '/problemas/muitas-tentativas' },
        { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '240' } },
      );
    await envio;

    expect(fixture.componentInstance.aviso()).toContain('aguarde 4 minutos');
    expect(fixture.componentInstance.aguardar()).toBe(240);
    fixture.destroy();
  });

  it('só volta para rotas internas', () => {
    expect(destinoSeguro('/clientes?busca=ana')).toBe('/clientes?busca=ana');
    expect(destinoSeguro('//site.com')).toBe('/painel');
    expect(destinoSeguro('/\\site.com')).toBe('/painel');
    expect(destinoSeguro('https://site.com')).toBe('/painel');
    expect(destinoSeguro(undefined)).toBe('/painel');
  });
});
