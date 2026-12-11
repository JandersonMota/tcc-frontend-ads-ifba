import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { Sessao } from '../../nucleo/sessao/sessao';
import { AtividadesDoProcesso, separar } from './atividades-do-processo';

const esperar = () => new Promise((r) => setTimeout(r));
const atividade = (dados: Partial<AtividadeResponse>): AtividadeResponse => ({
  id: 'a',
  titulo: 'Tarefa',
  status: 'A_FAZER',
  statusAnterior: null,
  prioridade: 'MEDIA',
  prazo: null,
  processoId: 'p1',
  clienteId: null,
  responsavelId: null,
  equipeId: null,
  descricao: null,
  tipo: null,
  criadaEm: '',
  criadaPor: null,
  atualizadaEm: '',
  ...dados,
});

describe('AtividadesDoProcesso', () => {
  it('põe as abertas por prazo e separa as concluídas e canceladas', () => {
    const { abertas, fechadas } = separar([
      atividade({ id: 'sem-prazo' }),
      atividade({ id: 'depois', prazo: '2026-12-20' }),
      atividade({ id: 'feita', status: 'CONCLUIDA', prazo: '2026-12-01' }),
      atividade({ id: 'antes', prazo: '2026-12-10', status: 'EM_ANDAMENTO' }),
    ]);
    expect(abertas.map((a) => a.id)).toEqual(['antes', 'depois', 'sem-prazo']);
    expect(fechadas.map((a) => a.id)).toEqual(['feita']);
  });

  it('lista as do processo e cria com o processo já vinculado', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(Sessao).perfil.set({
      id: 'u0',
      nome: 'Helena',
      email: 'h@x.br',
      escritorioId: 'x',
      proprietario: false,
      permissoes: ['ATIVIDADE_VISUALIZAR', 'ATIVIDADE_CRIAR'],
    });
    const tela = TestBed.createComponent(AtividadesDoProcesso);
    tela.componentRef.setInput('id', 'p1');
    tela.detectChanges();
    const pedido = http.expectOne((r) => r.url.endsWith('/api/atividades'));
    expect(pedido.request.params.get('processoId')).toBe('p1');
    pedido.flush({
      content: [
        atividade({ id: 'a1', titulo: 'Contestação', responsavelId: 'u0' }),
        atividade({ id: 'a2', titulo: 'Protocolar', status: 'CONCLUIDA' }),
      ],
      page: { number: 0, size: 100, totalElements: 2, totalPages: 1 },
    });
    await esperar();
    tela.detectChanges();
    const texto = tela.nativeElement.textContent as string;
    expect(texto).toMatch(/A fazer · Helena/);
    expect(texto).toContain('Concluídas e canceladas (1)');
    const nova = tela.nativeElement.querySelector(
      'a[href^="/atividades/nova"]',
    ) as HTMLAnchorElement;
    expect(nova.getAttribute('href')).toBe('/atividades/nova?processo=p1');
    expect(tela.nativeElement.querySelector('a[href="/atividades/a1"]')).not.toBeNull();
  });
});
