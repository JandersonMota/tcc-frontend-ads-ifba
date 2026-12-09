import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Sessao } from '../../nucleo/sessao/sessao';
import { NovoCliente } from './novo-cliente';

const esperar = () => new Promise((r) => setTimeout(r));

// O primeiro teste compila o Material (expansão, select, toggle): passa dos 5 s padrão.
describe('NovoCliente', { timeout: 15_000 }, () => {
  let http: HttpTestingController;
  let dialogo: { open: ReturnType<typeof vi.fn> };

  function abrir(nome?: string, id?: string) {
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
    TestBed.inject(Sessao).perfil.set({
      permissoes: [id ? 'CLIENTE_EDITAR' : 'CLIENTE_CRIAR'],
    } as never);
    const fixture = TestBed.createComponent(NovoCliente);
    if (nome) fixture.componentRef.setInput('nome', nome);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    const tela = fixture.componentInstance;
    const texto = () => {
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    return { fixture, tela, texto };
  }

  function preencherObrigatorios(tela: NovoCliente) {
    tela.form.patchValue({
      nome: ' Ana Souza ',
      documento: '529.982.247-25',
      telefones: ['(71) 99999-8888'],
    });
  }

  afterEach(() => http.verify());

  it('PF só com os obrigatórios: envia sem pontuação e volta à lista', async () => {
    const { tela } = abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    preencherObrigatorios(tela);
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/clientes' });
    expect(pedido.request.body).toEqual({
      tipo: 'PF',
      nome: 'Ana Souza',
      documento: '52998224725',
      telefones: ['71999998888'],
    });
    expect(pedido.request.body).not.toHaveProperty('endereco', expect.anything());
    pedido.flush({ id: 'c1', documento: '52998224725' });
    await feito;
    expect(navegar).toHaveBeenCalledWith(['/clientes'], {
      queryParams: { busca: '52998224725' },
    });
  });

  it('PJ troca os rótulos e não envia a qualificação já preenchida', async () => {
    const { tela, texto } = abrir();
    tela.form.controls.qualificacao.patchValue({ profissao: 'Advogada' });
    tela.form.controls.tipo.setValue('PJ');
    expect(texto()).toContain('Razão social');
    expect(texto()).toContain('CNPJ');
    expect(texto()).toContain('Qualificação só se aplica a pessoa física');

    tela.form.patchValue({
      nome: 'Souza Ltda',
      documento: '12.ABC.345/01DE-35',
      telefones: ['7133334444'],
    });
    const feito = tela.enviar();
    const pedido = http.expectOne({ method: 'POST', url: '/api/clientes' });
    expect(pedido.request.body.documento).toBe('12ABC34501DE35');
    expect(pedido.request.body.profissao).toBeUndefined();
    pedido.flush({ id: 'c2', documento: '12ABC34501DE35' });
    await feito;
  });

  it('CPF com dígito errado avisa no campo e não envia', async () => {
    const { tela, texto } = abrir();
    preencherObrigatorios(tela);
    tela.form.controls.documento.setValue('529.982.247-24');
    await tela.enviar();
    expect(texto()).toContain('CPF inválido: confira os 11 dígitos.');
  });

  it('documento já cadastrado (409) aparece no campo com "Abrir cadastro"', async () => {
    const { tela, texto } = abrir();
    preencherObrigatorios(tela);
    const feito = tela.enviar();
    http
      .expectOne('/api/clientes')
      .flush(
        { type: '/problemas/documento-ja-cadastrado', detail: 'x' },
        { status: 409, statusText: 'x' },
      );
    await feito;
    expect(texto()).toContain('Já existe um cliente com este CPF no escritório');
    expect(texto()).toContain('Abrir cadastro');
  });

  it('erros por campo do backend (400) vão para o campo certo, inclusive na lista', async () => {
    const { tela, texto } = abrir();
    preencherObrigatorios(tela);
    const feito = tela.enviar();
    http.expectOne('/api/clientes').flush(
      {
        type: '/problemas/dados-invalidos',
        campos: [{ campo: 'telefones[0]', mensagem: 'Cada telefone deve ter até 25 caracteres.' }],
      },
      { status: 400, statusText: 'x' },
    );
    await feito;
    expect(texto()).toContain('Cada telefone deve ter até 25 caracteres.');
  });

  it('chega com o nome da busca (?nome=)', async () => {
    const { tela } = abrir('joão');
    expect(tela.form.controls.nome.value).toBe('joão');
  });

  describe('editar', () => {
    const cliente = {
      id: 'c1',
      tipo: 'PF',
      nome: 'Ana Souza',
      documento: '52998224725',
      telefones: ['71999998888', '7133334444'],
      email: null,
      nacionalidade: 'brasileira',
      estadoCivil: 'CASADO',
      profissao: null,
      endereco: {
        cep: '40000000',
        uf: 'BA',
        logradouro: null,
        numero: null,
        complemento: null,
        bairro: null,
        cidade: null,
      },
      ativo: true,
      cadastradoEm: '2026-01-01T00:00:00Z',
    };

    it('carrega o cliente pontuado, sem marcar como alterado, e salva com PUT', async () => {
      const { tela, texto } = abrir(undefined, 'c1');
      expect(texto()).toContain('Carregando o cliente');
      http.expectOne({ method: 'GET', url: '/api/clientes/c1' }).flush(cliente);
      await esperar();
      expect(texto()).toContain('Editar cliente');
      expect(texto()).toContain('Salvar alterações');
      expect(tela.form.getRawValue()).toMatchObject({
        documento: '529.982.247-25',
        telefones: ['(71) 99999-8888', '(71) 3333-4444'],
        qualificacao: { nacionalidade: 'brasileira', estadoCivil: 'CASADO' },
        endereco: { cep: '40000-000', uf: 'BA' },
      });
      expect(await tela.podeSair()).toBe(true);

      const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      tela.form.controls.nome.setValue('Ana Souza Lima');
      const feito = tela.enviar();
      const pedido = http.expectOne({ method: 'PUT', url: '/api/clientes/c1' });
      expect(pedido.request.body).toMatchObject({
        nome: 'Ana Souza Lima',
        documento: '52998224725',
        telefones: ['71999998888', '7133334444'],
        estadoCivil: 'CASADO',
        endereco: { cep: '40000000', uf: 'BA' },
      });
      pedido.flush({ ...cliente, nome: 'Ana Souza Lima' });
      await feito;
      expect(navegar).toHaveBeenCalledWith(['/clientes'], {
        queryParams: { busca: '52998224725' },
      });
    });

    it('cliente inexistente (404) mostra o aviso em vez do formulário', async () => {
      const { texto } = abrir(undefined, 'xx');
      http
        .expectOne('/api/clientes/xx')
        .flush({ type: '/problemas/nao-encontrado' }, { status: 404, statusText: 'x' });
      await esperar();
      expect(texto()).toContain('Este cliente não existe ou foi excluído.');
      expect(texto()).not.toContain('Salvar alterações');
    });
  });

  it('só pergunta antes de sair quando há algo preenchido', async () => {
    const { tela } = abrir();
    expect(await tela.podeSair()).toBe(true);
    tela.form.markAsDirty();
    expect(await tela.podeSair()).toBe(false);
    expect(dialogo.open).toHaveBeenCalledTimes(1);
    await esperar();
  });
});
