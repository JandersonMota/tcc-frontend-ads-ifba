import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { EquipeForm, candidatos } from './equipe-form';
import { Equipes, iniciais } from './equipes';

const esperar = () => new Promise((r) => setTimeout(r));
const membro = (id: string, nome: string, ativo = true) => ({
  id,
  nome,
  email: `${id}@x.br`,
  ativo,
});
const equipe = {
  id: 'e1',
  nome: 'Contencioso',
  descricao: 'Ações cíveis',
  membros: [membro('u1', 'Ana Souza'), membro('u2', 'Bruno Lima', false)],
  criadaEm: '',
  atualizadaEm: '',
};

function sessao(permissoes: string[]) {
  TestBed.inject(Sessao).perfil.set({
    id: 'u0',
    nome: 'Helena',
    email: 'h@x.br',
    escritorioId: 'x',
    proprietario: false,
    permissoes,
  });
}

describe('regras das equipes', () => {
  it('faz iniciais e oferece ativos mais os membros atuais', () => {
    expect(iniciais('Ana Maria Souza')).toBe('AS');
    expect(iniciais('Bruno')).toBe('B');
    const opcoes = candidatos(
      [membro('u1', 'Ana Souza'), membro('u3', 'Carla', false), membro('u4', 'Davi')],
      [membro('u2', 'Bruno Lima', false)],
    );
    expect(opcoes.map((o) => o.id)).toEqual(['u1', 'u2', 'u4']);
  });
});

describe('Equipes', () => {
  let http: HttpTestingController;

  function preparar(permissoes: string[], dialogo?: unknown) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ...(dialogo ? [{ provide: MatDialog, useValue: dialogo }] : []),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    sessao(permissoes);
  }

  it('lista com membros e, sem EQUIPE_CRIAR, _EDITAR e _EXCLUIR, só lê', async () => {
    preparar(['ATIVIDADE_VISUALIZAR']);
    const tela = TestBed.createComponent(Equipes);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/equipes')).flush([equipe]);
    await esperar();
    tela.detectChanges();
    const texto = tela.nativeElement.textContent as string;
    expect(texto).toContain('2 membros: Ana Souza, Bruno Lima (desativado)');
    expect(texto).not.toContain('Nova equipe');
    expect(
      tela.nativeElement.querySelector('[aria-label="Editar a equipe Contencioso"]'),
    ).toBeNull();
  });

  it.each(['EQUIPE_EDITAR', 'EQUIPE_MEMBROS_DEFINIR'])(
    'com só %s, edita mas não cria nem exclui',
    async (permissao) => {
      preparar(['ATIVIDADE_VISUALIZAR', permissao]);
      const tela = TestBed.createComponent(Equipes);
      await esperar();
      http.expectOne((r) => r.url.endsWith('/api/equipes')).flush([equipe]);
      await esperar();
      tela.detectChanges();
      const el = tela.nativeElement as HTMLElement;
      expect(el.querySelector('[aria-label="Editar a equipe Contencioso"]')).not.toBeNull();
      expect(el.querySelector('[aria-label="Excluir a equipe Contencioso"]')).toBeNull();
      expect(el.textContent).not.toContain('Nova equipe');
    },
  );

  it('exclui depois de confirmar', async () => {
    const dialogo = { open: vi.fn(() => ({ afterClosed: () => of('confirmar') })) };
    preparar(['ATIVIDADE_VISUALIZAR', 'EQUIPE_EXCLUIR'], dialogo);
    const tela = TestBed.createComponent(Equipes);
    await esperar();
    http.expectOne((r) => r.url.endsWith('/api/equipes')).flush([equipe]);
    await esperar();
    void tela.componentInstance.excluir(equipe);
    await esperar();
    http.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/api/equipes/e1')).flush('');
    await esperar();
    expect(tela.componentInstance.equipes()).toEqual([]);
  });

  function prepararForm(permissoes: string[], fechar: () => void) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: MAT_DIALOG_DATA,
          useValue: { equipe, usuarios: [membro('u1', 'Ana Souza'), membro('u3', 'Carla')] },
        },
        { provide: MatDialogRef, useValue: { close: fechar } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    sessao(permissoes);
    return TestBed.createComponent(EquipeForm).componentInstance;
  }

  it('o formulário altera dados e só redefine os membros se mudaram', async () => {
    const fechar = vi.fn();
    const form = prepararForm(['EQUIPE_EDITAR', 'EQUIPE_MEMBROS_DEFINIR'], fechar);
    form.form.patchValue({ nome: 'Contencioso cível', membroIds: ['u1', 'u3'] });

    void form.salvar();
    const alterar = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/equipes/e1'));
    expect(alterar.request.body).toEqual({ nome: 'Contencioso cível', descricao: 'Ações cíveis' });
    alterar.flush(equipe);
    await esperar();
    const membros = http.expectOne((r) => r.url.endsWith('/api/equipes/e1/membros'));
    expect(membros.request.body).toEqual({ membroIds: ['u1', 'u3'] });
    membros.flush({ ...equipe, nome: 'Contencioso cível' });
    await esperar();
    expect(fechar).toHaveBeenCalledWith(expect.objectContaining({ nome: 'Contencioso cível' }));
  });

  it('com só EQUIPE_MEMBROS_DEFINIR, o formulário muda só os membros', async () => {
    const fechar = vi.fn();
    const form = prepararForm(['EQUIPE_MEMBROS_DEFINIR'], fechar);
    expect(form.form.controls.nome.disabled).toBe(true);
    expect(form.form.controls.membroIds.enabled).toBe(true);
    form.form.patchValue({ membroIds: ['u1', 'u3'] });

    void form.salvar();
    http.expectNone((r) => r.method === 'PUT' && r.url.endsWith('/api/equipes/e1'));
    http.expectOne((r) => r.url.endsWith('/api/equipes/e1/membros')).flush(equipe);
    await esperar();
    expect(fechar).toHaveBeenCalled();
  });
});
