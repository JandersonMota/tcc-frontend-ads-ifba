import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { permissoesPorArea } from '../compartilhado/permissoes';
import { Perfil } from './perfil';

const esperar = () => new Promise((r) => setTimeout(r));

describe('permissoesPorArea', () => {
  it('traduz os códigos e marca as áreas sem acesso', () => {
    const areas = permissoesPorArea([
      'CLIENTE_VISUALIZAR',
      'CLIENTE_CRIAR',
      'FINANCEIRO_PAGAMENTO_REGISTRAR',
    ]);
    expect(areas.find((a) => a.area === 'Clientes')?.acoes).toEqual(['ver', 'cadastrar']);
    expect(areas.find((a) => a.area === 'Financeiro')?.acoes).toEqual(['registrar pagamentos']);
    expect(areas.find((a) => a.area === 'Processos')?.acoes).toEqual([]);
  });
});

describe('Perfil', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  it('mostra quem é, o escritório e as permissões em linguagem natural', async () => {
    const http = TestBed.inject(HttpTestingController);
    const tela = TestBed.createComponent(Perfil);
    http
      .expectOne((r) => r.url.endsWith('/api/perfil'))
      .flush({
        id: 'u1',
        nome: 'Rafael Lima',
        email: 'rafael@silva.adv.br',
        escritorioId: 'e1',
        proprietario: false,
        permissoes: ['ATIVIDADE_VISUALIZAR', 'ATIVIDADE_DELEGAR'],
      });
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/escritorio')).flush({ nome: 'Silva & Associados' });
    await esperar();
    tela.detectChanges();

    const texto = tela.nativeElement.textContent as string;
    expect(texto).toContain('Rafael Lima');
    expect(texto).toContain('Silva & Associados');
    expect(texto).not.toContain('Proprietário do escritório');
    expect(texto).toMatch(/Atividades\s?ver · delegar/);
    expect(texto).toMatch(/Clientes\s?sem acesso/);
    expect(texto).toContain('fale com o proprietário');
    http.verify();
  });
});
