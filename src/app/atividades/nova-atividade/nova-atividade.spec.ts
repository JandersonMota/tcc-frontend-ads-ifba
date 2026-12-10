import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ProcessoResponse } from '../../api/models/processo-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { NovaAtividade } from './nova-atividade';

const esperar = () => new Promise((r) => setTimeout(r));
const processo = (clientes: { id: string; nome: string }[]) =>
  ({
    id: 'p1',
    numeroCnj: '0001234-91.2026.8.05.0001',
    status: 'ATIVO',
    clientes,
  }) as ProcessoResponse;

describe('NovaAtividade', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let dialogo: { open: ReturnType<typeof vi.fn> };

  function abrir(entradas: { processo?: string; cliente?: string } = {}) {
    dialogo = { open: vi.fn(() => ({ afterClosed: () => of(undefined) })) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialog, useValue: dialogo },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ id: 'u1', permissoes: ['ATIVIDADE_CRIAR'] } as never);
    const fixture = TestBed.createComponent(NovaAtividade);
    for (const [nome, valor] of Object.entries(entradas))
      fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('só com o título: envia prioridade Média e volta para Minhas', async () => {
    const { tela, texto } = abrir();
    expect(texto()).toContain('Responsável: você.');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.form.patchValue({ titulo: ' Protocolar contestação ' });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/atividades' });
    expect(pedido.request.body).toEqual({ titulo: 'Protocolar contestação', prioridade: 'MEDIA' });
    pedido.flush({ id: 'a1' });
    await feito;
    expect(navegar).toHaveBeenCalledWith(['/atividades', 'a1']);
  });

  it('sem título não envia', async () => {
    const { tela, texto } = abrir();
    await tela.enviar();
    expect(texto()).toContain('Informe o título.');
  });

  it('processo com um só cliente sugere o cliente, e os dois vão no envio', async () => {
    const { tela, texto } = abrir();
    tela.escolherProcesso(processo([{ id: 'c1', nome: 'Ana Souza' }]));
    expect(texto()).toContain('Ana Souza');
    expect(texto()).toContain('(o cliente do processo)');

    tela.form.patchValue({ titulo: 'Juntar procuração', prioridade: 'ALTA' });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const feito = tela.enviar();
    const pedido = http.expectOne('/api/atividades');
    expect(pedido.request.body).toMatchObject({
      prioridade: 'ALTA',
      processoId: 'p1',
      clienteId: 'c1',
    });
    pedido.flush({ id: 'a1' });
    await feito;
  });

  it('processo com vários clientes não escolhe por você', () => {
    const { tela } = abrir();
    tela.escolherProcesso(
      processo([
        { id: 'c1', nome: 'Ana' },
        { id: 'c2', nome: 'João' },
      ]),
    );
    expect(tela.clienteEscolhido()).toBeNull();
  });

  it('chega com o processo de ?processo=', async () => {
    const { tela } = abrir({ processo: 'p1' });
    http.expectOne('/api/processos/p1').flush(processo([]));
    await esperar();
    expect(tela.processoEscolhido()?.id).toBe('p1');
    // Pré-preenchido não conta como alteração.
    expect(await tela.podeSair()).toBe(true);
  });

  it('só pergunta antes de sair quando há algo preenchido', async () => {
    const { tela } = abrir();
    tela.form.markAsDirty();
    expect(await tela.podeSair()).toBe(false);
    expect(dialogo.open).toHaveBeenCalledTimes(1);
  });
});

describe('NovaAtividade editando', { timeout: 15_000 }, () => {
  let http: HttpTestingController;

  async function abrir() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ id: 'u1', permissoes: ['ATIVIDADE_EDITAR'] } as never);
    const fixture = TestBed.createComponent(NovaAtividade);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
    http.expectOne('/api/atividades/a1').flush({
      id: 'a1',
      titulo: 'Protocolar contestação',
      prazo: '2026-12-15',
      prioridade: 'ALTA',
      tipo: null,
      descricao: 'Texto',
      processoId: 'p1',
      clienteId: 'c1',
    });
    await esperar();
    http.expectOne('/api/processos/p1').flush(processo([{ id: 'c2', nome: 'Outro' }]));
    http.expectOne('/api/clientes/c1').flush({ id: 'c1', nome: 'Ana Souza', ativo: true });
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('carrega os dados e os vínculos sem marcar alteração', async () => {
    const { tela, texto } = await abrir();
    expect(texto()).toContain('Editar atividade');
    expect(texto()).toContain('Salvar alterações');
    expect(texto()).not.toContain('Responsável: você.');
    expect(tela.form.getRawValue()).toMatchObject({
      titulo: 'Protocolar contestação',
      prioridade: 'ALTA',
    });
    expect(tela.clienteEscolhido()?.nome).toBe('Ana Souza');
    expect(await tela.podeSair()).toBe(true);
  });

  it('tirar o processo e salvar envia sem processoId e volta ao detalhe', async () => {
    const { tela } = await abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    tela.tirarProcesso();
    tela.form.patchValue({ descricao: '' });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'PUT', url: '/api/atividades/a1' });
    expect(pedido.request.body).toEqual({
      titulo: 'Protocolar contestação',
      prazo: '2026-12-15',
      prioridade: 'ALTA',
      clienteId: 'c1',
    });
    pedido.flush({ id: 'a1' });
    await feito;
    expect(navegar).toHaveBeenCalledWith(['/atividades', 'a1']);
  });
});
