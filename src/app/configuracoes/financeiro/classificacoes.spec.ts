import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { Classificacoes } from './classificacoes';

const esperar = () => new Promise((r) => setTimeout(r));
const base = { criadoEm: '', atualizadoEm: '', criadoPor: null };
const categorias = [
  { ...base, id: 'c1', nome: 'Honorários', tipo: 'RECEITA' as const },
  { ...base, id: 'c2', nome: 'Aluguel', tipo: 'DESPESA' as const },
];
const centros = [{ ...base, id: 'k1', nome: 'Sede' }];

describe('Categorias e centros de custo', () => {
  let http: HttpTestingController;

  async function abrir(permissoes: string[], providers: unknown[] = []) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...(providers as never[])],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u0',
      nome: 'Helena',
      email: 'h@x.br',
      escritorioId: 'x',
      proprietario: false,
      permissoes,
    });
    const tela = TestBed.createComponent(Classificacoes);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/financeiro/categorias')).flush(categorias);
    http.expectOne((r) => r.url.endsWith('/api/financeiro/centros-custo')).flush(centros);
    await esperar();
    tela.detectChanges();
    return tela;
  }
  const el = (tela: { nativeElement: HTMLElement }, seletor: string) =>
    tela.nativeElement.querySelector(seletor) as HTMLInputElement;
  const enter = (campo: HTMLElement) =>
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

  it('separa receitas, despesas e centros; só lê sem permissão de mudar', async () => {
    const tela = await abrir(['FINANCEIRO_VISUALIZAR']);
    const secoes = [...tela.nativeElement.querySelectorAll('section')].map(
      (s) => (s as HTMLElement).textContent,
    );
    expect(secoes[0]).toContain('Honorários');
    expect(secoes[1]).toContain('Aluguel');
    expect(secoes[2]).toContain('Sede');
    expect(el(tela, '[aria-label="Renomear Sede"]')).toBeNull();
    expect(el(tela, 'input')).toBeNull();
  });

  it('cria com Enter e mostra o nome repetido na linha', async () => {
    const tela = await abrir(['FINANCEIRO_VISUALIZAR', 'FINANCEIRO_CRIAR']);
    const campo = el(tela, '[aria-label="Nova categoria de despesa"]');
    campo.value = 'Aluguel';
    enter(campo);
    const pedido = http.expectOne(
      (r) => r.method === 'POST' && r.url.endsWith('/api/financeiro/categorias'),
    );
    expect(pedido.request.body).toEqual({ nome: 'Aluguel', tipo: 'DESPESA' });
    pedido.flush(
      { status: 409, type: '/problemas/categoria-ja-existe', detail: 'Já existe uma categoria.' },
      { status: 409, statusText: 'Conflict' },
    );
    await esperar();
    tela.detectChanges();
    expect(el(tela, '#erro-DESPESA').textContent).toContain('Já existe uma categoria.');
    expect(campo.value).toBe('Aluguel');
  });

  it('renomeia na linha com Enter', async () => {
    const tela = await abrir(['FINANCEIRO_VISUALIZAR', 'FINANCEIRO_EDITAR']);
    el(tela, '[aria-label="Renomear Sede"]').click();
    tela.detectChanges();
    const campo = el(tela, '[aria-label="Novo nome de Sede"]');
    expect(document.activeElement).toBe(campo);
    campo.value = 'Filial';
    enter(campo);
    const pedido = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/centros-custo/k1'));
    expect(pedido.request.body).toEqual({ nome: 'Filial' });
    pedido.flush({ ...centros[0], nome: 'Filial' });
    await esperar();
    tela.detectChanges();
    expect(el(tela, '[aria-label="Renomear Filial"]')).not.toBeNull();
  });

  it('em uso: não exclui e oferece renomear', async () => {
    const avisos = { open: vi.fn(() => ({ onAction: () => of(undefined) })) };
    const tela = await abrir(
      ['FINANCEIRO_VISUALIZAR', 'FINANCEIRO_EDITAR', 'FINANCEIRO_EXCLUIR'],
      [
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of('confirmar') }) } },
        { provide: MatSnackBar, useValue: avisos },
      ],
    );
    el(tela, '[aria-label="Excluir Honorários"]').click();
    await esperar();
    http
      .expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categorias/c1'))
      .flush(
        { status: 422, type: '/problemas/categoria-em-uso', detail: 'A categoria está em uso.' },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    await esperar();
    tela.detectChanges();
    expect(avisos.open).toHaveBeenCalledWith('A categoria está em uso.', 'Renomear', {
      duration: 8000,
    });
    expect(el(tela, '[aria-label="Novo nome de Honorários"]')).not.toBeNull();
  });
});
