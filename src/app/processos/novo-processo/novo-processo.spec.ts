import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { NovoProcesso, lerValor } from './novo-processo';

const esperar = () => new Promise((r) => setTimeout(r));
const CNJ = '0001234-91.2026.8.05.0001';

describe('NovoProcesso', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  function abrir(cliente?: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(undefined) }) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u1',
      nome: 'Helena',
      permissoes: ['PROCESSO_CRIAR'],
    } as never);
    const fixture = TestBed.createComponent(NovoProcesso);
    if (cliente) fixture.componentRef.setInput('cliente', cliente);
    fixture.detectChanges();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http?.verify());

  it('lê valores em reais escritos de vários jeitos', () => {
    expect(lerValor('R$ 50.000,00')).toBe(50000);
    expect(lerValor('1.234,5')).toBe(1234.5);
    expect(lerValor('50000.25')).toBe(50000.25);
    expect(lerValor('50.000')).toBe(50000);
    expect(lerValor('12,345')).toBeNull();
    expect(lerValor('abc')).toBeNull();
  });

  it('só com o número: envia sem pontuação e define quem cadastra como advogado', async () => {
    const { tela } = abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.patchValue({ numeroCnj: CNJ, valorCausa: 'R$ 1.500,50' });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/processos' });
    expect(pedido.request.body).toEqual({ numeroCnj: '00012349120268050001', valorCausa: 1500.5 });
    pedido.flush({ id: 'p1', numeroCnj: CNJ });
    await esperar();
    const advogados = http.expectOne({ method: 'PUT', url: '/api/processos/p1/advogados' });
    expect(advogados.request.body).toEqual({ advogadoIds: ['u1'] });
    advogados.flush({});
    await feito;
    expect(navegar).toHaveBeenCalledWith(['/processos', 'p1'], {});
  });

  it('vindo da ficha do cliente, já vincula o cliente; falha no vínculo não desfaz o cadastro', async () => {
    const { tela, texto } = abrir('c1');
    http.expectOne('/api/clientes/c1').flush({ id: 'c1', nome: 'Ana Souza', ativo: true });
    await esperar();
    expect(texto()).toContain('Ana Souza');

    const aviso = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.patchValue({ numeroCnj: CNJ });
    const feito = tela.enviar();
    http.expectOne('/api/processos').flush({ id: 'p1', numeroCnj: CNJ });
    await esperar();
    const clientes = http.expectOne({ method: 'PUT', url: '/api/processos/p1/clientes' });
    expect(clientes.request.body).toEqual({ clienteIds: ['c1'] });
    clientes.flush({}, { status: 500, statusText: 'x' });
    http.expectOne('/api/processos/p1/advogados').flush({});
    await feito;
    expect(aviso.mock.calls[0][0]).toContain('não foi possível vincular os clientes');
    expect(navegar).toHaveBeenCalledWith(['/processos', 'p1'], {
      queryParams: { aba: 'envolvidos' },
    });
  });

  it('número com dígito errado e data antes do ano do número não são enviados', async () => {
    const { tela, texto } = abrir();
    tela.form.patchValue({ numeroCnj: '0001234-90.2026.8.05.0001' });
    await tela.enviar();
    expect(texto()).toContain('Número CNJ inválido');

    tela.form.patchValue({ numeroCnj: CNJ, dataDistribuicao: '2025-12-31' });
    await tela.enviar();
    expect(texto()).toContain('não pode ser anterior a 2026');
  });

  it('número já cadastrado (409) aparece no campo com "Abrir processo"', async () => {
    const { tela, texto } = abrir();
    tela.form.patchValue({ numeroCnj: CNJ });
    const feito = tela.enviar();
    http
      .expectOne('/api/processos')
      .flush(
        { type: '/problemas/numero-cnj-ja-cadastrado', detail: 'x' },
        { status: 409, statusText: 'x' },
      );
    await feito;
    expect(texto()).toContain('Já existe um processo com este número CNJ.');
    expect(texto()).toContain('Abrir processo');
  });
});
