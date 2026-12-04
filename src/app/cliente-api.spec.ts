import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Api } from './api/api';
import { baixarDocumentosDoCliente } from './api/fn/documentos/baixar-documentos-do-cliente';
import { buscarProcesso } from './api/fn/processos/buscar-processo';
import { ProcessoResponse } from './api/models/processo-response';

// O cliente gerado (src/app/api, npm run api:gerar) chama a API por caminho relativo
// (/api/...), atendido pelo proxy do ng serve, e lê JSON e arquivos com o tipo certo.
describe('Cliente da API', () => {
  let api: Api;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('busca o processo em /api/processos/{id} e lê o JSON', async () => {
    const resposta = api.invoke(buscarProcesso, { id: 'p1' });

    const requisicao = http.expectOne('/api/processos/p1');
    expect(requisicao.request.method).toBe('GET');
    expect(requisicao.request.responseType).toBe('json');
    requisicao.flush({ id: 'p1', numeroCnj: '0000001-91.2025.8.05.0001' } as ProcessoResponse);

    expect((await resposta).numeroCnj).toBe('0000001-91.2025.8.05.0001');
  });

  it('baixa o conteúdo do documento como arquivo', async () => {
    const resposta = api.invoke(baixarDocumentosDoCliente, { id: 'c1', documentoId: 'd1' });

    const requisicao = http.expectOne('/api/clientes/c1/documentos/d1/conteudo');
    expect(requisicao.request.responseType).toBe('blob');
    requisicao.flush(new Blob(['%PDF-']));

    expect(await resposta).toBeInstanceOf(Blob);
  });
});
