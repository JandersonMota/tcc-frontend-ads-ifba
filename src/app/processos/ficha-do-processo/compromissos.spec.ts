import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AudienciaResponse } from '../../api/models/audiencia-response';
import { PrazoResponse } from '../../api/models/prazo-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { DialogoAudiencia, DialogoPrazo, paraDataHoraLocal, paraIso } from './compromissos';

const esperar = () => new Promise((r) => setTimeout(r));
const usuarios = {
  content: [
    { id: 'u1', nome: 'Rafael', ativo: true },
    { id: 'u2', nome: 'Lucas', ativo: true },
    { id: 'u3', nome: 'Saiu', ativo: false },
  ],
  page: {},
};

describe('data e hora da audiência', () => {
  it('ida e volta entre o ISO com fuso e o campo datetime-local', () => {
    const local = '2026-12-10T14:30';
    expect(paraDataHoraLocal(paraIso(local))).toBe(local);
  });
});

describe('diálogos de prazo e audiência', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let fechar: ReturnType<typeof vi.fn>;

  async function abrir<T>(componente: Type<T>, item?: unknown, lista: 'ok' | 'proibido' = 'ok') {
    fechar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close: fechar } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { processoId: 'p1', item, pessoas: [{ id: 'u1', nome: 'Rafael' }] },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({ id: 'u1', nome: 'Rafael', permissoes: [] } as never);
    const fixture = TestBed.createComponent(componente);
    fixture.detectChanges();
    const pedido = http.expectOne('/api/usuarios?size=200');
    if (lista === 'ok') pedido.flush(usuarios);
    else pedido.flush({ status: 403 }, { status: 403, statusText: 'Forbidden' });
    await esperar();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('novo prazo: só os obrigatórios, Média, e você como responsável', async () => {
    const { tela } = await abrir(DialogoPrazo);
    expect(tela.pessoas().map((p) => p.nome)).toEqual(['Rafael', 'Lucas']);
    tela.form.patchValue({ descricao: ' Contestação ', dataFim: '2026-12-20' });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/processos/p1/prazos' });
    expect(pedido.request.body).toEqual({
      descricao: 'Contestação',
      dataFim: '2026-12-20',
      prioridade: 'MEDIA',
      responsavelId: 'u1',
    });
    pedido.flush({ id: 'z1' });
    await feito;
    expect(fechar).toHaveBeenCalledWith({ id: 'z1' });
  });

  it('prazo: início depois do fim não envia; outro responsável é avisado', async () => {
    const { tela, texto } = await abrir(DialogoPrazo);
    tela.form.patchValue({ descricao: 'Recurso', dataFim: '2026-12-10', dataInicio: '2026-12-12' });
    await tela.enviar();
    expect(texto()).toContain('O início não pode ser depois da data final.');
    tela.responsavel.setValue('u2');
    expect(texto()).toContain('Lucas será notificado.');
  });

  it('editar prazo usa PUT e mostra o erro da API no diálogo', async () => {
    const prazo = {
      id: 'z1',
      descricao: 'Contestação',
      dataFim: '2026-12-20',
      dataInicio: null,
      prioridade: 'ALTA',
      responsavelId: 'u2',
    } as PrazoResponse;
    const { tela, texto } = await abrir(DialogoPrazo, prazo);
    expect(tela.form.controls.prioridade.value).toBe('ALTA');
    expect(texto()).toContain('Editar prazo');
    const feito = tela.enviar();
    http
      .expectOne({ method: 'PUT', url: '/api/processos/p1/prazos/z1' })
      .flush(
        { status: 422, detail: 'Prazo cumprido não é alterado.' },
        { status: 422, statusText: 'Unprocessable' },
      );
    await feito;
    expect(texto()).toContain('Prazo cumprido não é alterado.');
    expect(fechar).not.toHaveBeenCalled();
  });

  it('nova audiência: tipo e data/hora obrigatórios, envia a hora com fuso', async () => {
    const { tela } = await abrir(DialogoAudiencia, undefined, 'proibido');
    // Sem acesso aos usuários, ficam as pessoas que a ficha conhece.
    expect(tela.pessoas()).toEqual([{ id: 'u1', nome: 'Rafael' }]);
    await tela.enviar();
    expect(tela.form.controls.tipo.hasError('required')).toBe(true);

    tela.form.patchValue({
      tipo: 'CONCILIACAO',
      dataHora: '2026-12-10T14:30',
      local: ' https://meet.exemplo/sala ',
    });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/processos/p1/audiencias' });
    expect(pedido.request.body).toEqual({
      tipo: 'CONCILIACAO',
      dataHora: new Date('2026-12-10T14:30').toISOString(),
      local: 'https://meet.exemplo/sala',
      responsavelId: 'u1',
    });
    pedido.flush({ id: 'au1' });
    await feito;
  });

  it('editar audiência preenche a hora local', async () => {
    const audiencia = {
      id: 'au1',
      tipo: 'UNA',
      dataHora: new Date('2026-12-12T09:00').toISOString(),
      local: null,
      observacoes: null,
      responsavelId: 'u1',
    } as AudienciaResponse;
    const { tela } = await abrir(DialogoAudiencia, audiencia);
    expect(tela.form.getRawValue()).toMatchObject({ tipo: 'UNA', dataHora: '2026-12-12T09:00' });
  });
});
