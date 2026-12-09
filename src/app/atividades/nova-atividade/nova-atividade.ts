import { Component, ElementRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { Api } from '../../api/api';
import { criarAtividade } from '../../api/fn/atividades/criar-atividade';
import { buscarCliente } from '../../api/fn/clientes/buscar-cliente';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { buscarProcesso } from '../../api/fn/processos/buscar-processo';
import { listarProcesso } from '../../api/fn/processos/listar-processo';
import { AtividadeRequest } from '../../api/models/atividade-request';
import { ClienteResponse } from '../../api/models/cliente-response';
import { ProcessoResponse } from '../../api/models/processo-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { DocumentoPipe } from '../../compartilhado/formatos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

interface Vinculo {
  id: string;
  nome: string;
}
const MAXIMO_DESCRICAO = 5000;

/** Nova atividade (HU18), especificada em docs/ux-ui/05-telas/atividades.md §4. Limites iguais aos do AtividadeRequest. */
@Component({
  selector: 'app-nova-atividade',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatAutocompleteModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    DocumentoPipe,
  ],
  templateUrl: './nova-atividade.html',
  styleUrl: './nova-atividade.scss',
})
export class NovaAtividade implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly sessao = inject(Sessao);

  /** ?processo= e ?cliente=, vindos da ficha do processo ou do cliente. */
  readonly processo = input<string>();
  readonly cliente = input<string>();

  readonly form = this.fb.group({
    titulo: ['', [Validators.required, Validators.maxLength(200)]],
    prazo: [''],
    prioridade: this.fb.control<'ALTA' | 'MEDIA' | 'BAIXA'>('MEDIA'),
    tipo: ['', Validators.maxLength(60)],
    descricao: ['', Validators.maxLength(MAXIMO_DESCRICAO)],
  });

  // Fora do form: o texto da busca não é um dado da atividade.
  readonly buscaProcesso = new FormControl('', { nonNullable: true });
  readonly buscaCliente = new FormControl('', { nonNullable: true });
  readonly processoEscolhido = signal<Vinculo | null>(null);
  readonly clienteEscolhido = signal<Vinculo | null>(null);
  readonly sugestoesProcesso = signal<ProcessoResponse[]>([]);
  readonly sugestoesCliente = signal<ClienteResponse[]>([]);
  /** O cliente veio sugerido pelo processo (só tinha um): a tela diz isso. */
  readonly clienteSugerido = signal(false);

  readonly semPermissao = computed(
    () => this.sessao.perfil() !== null && !this.sessao.pode('ATIVIDADE_CRIAR'),
  );
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);
  readonly MAXIMO_DESCRICAO = MAXIMO_DESCRICAO;
  private vinculosAlterados = false;
  private salvo = false;

  constructor() {
    this.buscaProcesso.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => this.sugerirProcessos(busca));
    this.buscaCliente.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => this.sugerirClientes(busca));
  }

  ngOnInit(): void {
    const processo = this.processo();
    const cliente = this.cliente();
    if (processo)
      void this.api
        .invoke(buscarProcesso, { id: processo })
        .then((p) => p.status !== 'DESATIVADO' && this.escolherProcesso(p, false))
        .catch(() => undefined); // sem o pré-preenchimento, a busca continua disponível
    if (cliente)
      void this.api
        .invoke(buscarCliente, { id: cliente })
        .then((c) => c.ativo && this.clienteEscolhido.set({ id: c.id, nome: c.nome }))
        .catch(() => undefined);
  }

  erro(campo: string): string {
    const erros = this.form.get(campo)?.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required']) return 'Informe o título.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    return '';
  }

  /** Ao escolher o processo com um só cliente, sugere esse cliente (se nenhum foi escolhido). */
  escolherProcesso(p: ProcessoResponse, alterou = true): void {
    this.processoEscolhido.set({ id: p.id, nome: p.numeroCnj });
    this.buscaProcesso.setValue('', { emitEvent: false });
    this.sugestoesProcesso.set([]);
    if (alterou) this.vinculosAlterados = true;
    if (!this.clienteEscolhido() && p.clientes.length === 1) {
      this.clienteEscolhido.set({ id: p.clientes[0].id, nome: p.clientes[0].nome });
      this.clienteSugerido.set(true);
    }
  }

  escolherCliente(c: ClienteResponse): void {
    this.clienteEscolhido.set({ id: c.id, nome: c.nome });
    this.clienteSugerido.set(false);
    this.buscaCliente.setValue('', { emitEvent: false });
    this.sugestoesCliente.set([]);
    this.vinculosAlterados = true;
  }

  tirarProcesso(): void {
    this.processoEscolhido.set(null);
    this.vinculosAlterados = true;
  }

  tirarCliente(): void {
    this.clienteEscolhido.set(null);
    this.clienteSugerido.set(false);
    this.vinculosAlterados = true;
  }

  async enviar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focarPrimeiroInvalido();
      return;
    }
    this.enviando.set(true);
    this.aviso.set(null);
    try {
      await this.api.invoke(criarAtividade, { body: this.corpo() });
      this.salvo = true;
      this.avisos.open('Atividade criada. Ela está em Minhas.', undefined, { duration: 5000 });
      // shortcut: volta para Minhas; trocar por /atividades/:id quando o detalhe (T19) existir.
      await this.router.navigate(['/atividades']);
    } catch (erro) {
      this.tratarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  /** Para o canDeactivate: só pergunta se há algo preenchido e não salvo. */
  async podeSair(): Promise<boolean> {
    if (this.salvo || !(this.form.dirty || this.vinculosAlterados)) return true;
    const resposta = await confirmar(this.dialog, {
      titulo: 'Sair sem criar a atividade?',
      consequencia: 'O que você preencheu será perdido.',
      rotuloConfirmar: 'Sair sem salvar',
    });
    return resposta === 'confirmar';
  }

  private corpo(): AtividadeRequest {
    const v = this.form.getRawValue();
    const texto = (valor: string) => valor.trim() || undefined;
    return {
      titulo: v.titulo.trim(),
      prazo: v.prazo || undefined,
      prioridade: v.prioridade,
      tipo: texto(v.tipo),
      descricao: texto(v.descricao),
      processoId: this.processoEscolhido()?.id,
      clienteId: this.clienteEscolhido()?.id,
    };
  }

  private async sugerirProcessos(busca: string): Promise<void> {
    const termo = busca.trim();
    if (termo.length < 2) return this.sugestoesProcesso.set([]);
    try {
      const pagina = await this.api.invoke(listarProcesso, { busca: termo, size: 10 });
      // Descarta a resposta de uma busca que já mudou; processo desativado não recebe atividade.
      if (this.buscaProcesso.value.trim() === termo)
        this.sugestoesProcesso.set(pagina.content.filter((p) => p.status !== 'DESATIVADO'));
    } catch {
      this.sugestoesProcesso.set([]);
    }
  }

  private async sugerirClientes(busca: string): Promise<void> {
    const termo = busca.trim();
    if (termo.length < 2) return this.sugestoesCliente.set([]);
    try {
      const pagina = await this.api.invoke(listarCliente, {
        busca: termo,
        situacao: 'ATIVO',
        size: 10,
      });
      if (this.buscaCliente.value.trim() === termo) this.sugestoesCliente.set(pagina.content);
    } catch {
      this.sugestoesCliente.set([]);
    }
  }

  private tratarErro(erro: unknown): void {
    const problema = lerProblema(erro);
    if (
      problema.codigo === 'dados-invalidos' &&
      aplicarErrosNoFormulario(this.form, problema.campos)
    ) {
      this.focarPrimeiroInvalido();
    } else if (problema.status === 403) {
      this.aviso.set('Você não tem permissão para criar atividades.');
    } else {
      // Inclui o cliente desativado ou o processo desativado entre a escolha e o envio.
      this.aviso.set(
        problema.status === 0 || problema.status >= 500
          ? ERRO_DE_REDE
          : (problema.detail ?? ERRO_DE_REDE),
      );
    }
  }

  private focarPrimeiroInvalido(): void {
    setTimeout(() =>
      this.elemento.nativeElement
        .querySelector<HTMLElement>('input.ng-invalid, textarea.ng-invalid')
        ?.focus(),
    );
  }
}
