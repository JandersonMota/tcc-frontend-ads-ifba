import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ParteResponse } from '../../api/models/parte-response';
import { DialogoParte } from './parte';

describe('DialogoParte', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let fechar: ReturnType<typeof vi.fn>;

  function abrir(parte?: ParteResponse) {
    fechar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close: fechar } },
        { provide: MAT_DIALOG_DATA, useValue: { processoId: 'p1', parte } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DialogoParte);
    fixture.detectChanges();
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { tela: fixture.componentInstance, texto };
  }

  afterEach(() => http.verify());

  it('sem polo e nome não envia', async () => {
    const { tela, texto } = abrir();
    await tela.enviar();
    expect(texto()).toContain('Escolha o polo.');
    expect(texto()).toContain('Informe o nome.');
  });

  it('valida o documento pelo tipo, e trocar o tipo revalida', () => {
    const { tela, texto } = abrir();
    const documento = tela.form.controls.documento;
    documento.setValue('11.222.333/0001-81'); // CNPJ válido
    documento.markAsTouched();
    expect(documento.hasError('documento')).toBe(true); // tipo padrão é PF
    expect(texto()).toContain('CPF inválido.');
    tela.form.controls.tipoPessoa.setValue('PJ');
    expect(documento.valid).toBe(true);
  });

  it('adiciona com o documento sem pontuação e devolve a parte', async () => {
    const { tela } = abrir();
    tela.form.patchValue({
      polo: 'PASSIVO',
      tipoPessoa: 'PJ',
      nome: ' Banco Exemplo S.A. ',
      documento: '11.222.333/0001-81',
    });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/processos/p1/partes' });
    expect(pedido.request.body).toEqual({
      polo: 'PASSIVO',
      tipoPessoa: 'PJ',
      nome: 'Banco Exemplo S.A.',
      documento: '11222333000181',
    });
    pedido.flush({ id: 'pt1' });
    await feito;
    expect(fechar).toHaveBeenCalledWith({ id: 'pt1' });
  });

  it('editar usa PUT; documento repetido aparece no campo', async () => {
    const { tela, texto } = abrir({
      id: 'pt1',
      polo: 'ATIVO',
      tipoPessoa: 'PF',
      nome: 'Ana Souza',
      documento: '52998224725',
    });
    expect(texto()).toContain('Editar parte');
    const feito = tela.enviar();
    http
      .expectOne({ method: 'PUT', url: '/api/processos/p1/partes/pt1' })
      .flush(
        { status: 409, type: '/problemas/documento-da-parte-repetido' },
        { status: 409, statusText: 'Conflict' },
      );
    await feito;
    expect(texto()).toContain('Esta parte já está no processo.');
    expect(fechar).not.toHaveBeenCalled();
  });
});
