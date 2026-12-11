import { Component, ElementRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { Api } from '../../api/api';
import { buscarCliente } from '../../api/fn/clientes/buscar-cliente';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { alterarHonorario } from '../../api/fn/financeiro/alterar-honorario';
import { buscarHonorario } from '../../api/fn/financeiro/buscar-honorario';
import { listarContrato } from '../../api/fn/financeiro/listar-contrato';
import { registrarHonorario } from '../../api/fn/financeiro/registrar-honorario';
import { listarProcessosDoCliente } from '../../api/fn/processos/listar-processos-do-cliente';
import { ClienteResponse } from '../../api/models/cliente-response';
import { ContratoResponse } from '../../api/models/contrato-response';
import { HonorarioRequest } from '../../api/models/honorario-request';
import { ProcessoResponse } from '../../api/models/processo-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { DocumentoPipe, lerValor, moeda } from '../../compartilhado/formatos';
import { TIPO_HONORARIO } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

/** Contratos que podem receber o honorário: vigentes, sem processo ou do processo escolhido (HU31). */
export function contratosCabiveis(
  contratos: ContratoResponse[],
  processoId: string,
): ContratoResponse[] {
  return contratos.filter(
    (c) => c.status === 'VIGENTE' && (!c.processoId || c.processoId === processoId),
  );
}

/** Novo e editar honorário (T25, HU22), em docs/ux-ui/05-telas/financeiro.md §4. */
@Component({
  selector: 'app-novo-honorario',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatAutocompleteModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    DocumentoPipe,
  ],
  templateUrl: './novo-honorario.html',
  styleUrl: './honorarios.scss',
})
export class NovoHonorario implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly sessao = inject(Sessao);

  /** /:id/editar. */
  readonly id = input<string>();

  readonly form = this.fb.group({
    processo: ['', Validators.required],
    tipo: this.fb.control<HonorarioRequest['tipo']>('FIXO'),
    valor: ['', [Validators.required, (c: AbstractControl) => this.validarValor(c)]],
    descricao: ['', [Validators.required, Validators.maxLength(500)]],
    contrato: [''],
  });
  readonly buscaCliente = new FormControl('', { nonNullable: true });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado'>('pronto');
  readonly clienteEscolhido = signal<{ id: string; nome: string } | null>(null);
  readonly sugestoes = signal<ClienteResponse[]>([]);
  readonly processos = signal<ProcessoResponse[]>([]);
  readonly todosContratos = signal<ContratoResponse[]>([]);
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);
  readonly tipos = Object.entries(TIPO_HONORARIO);
  readonly moeda = moeda;
  private readonly processoEscolhido = toSignal(this.form.controls.processo.valueChanges, {
    initialValue: '',
  });
  private readonly contratoEscolhido = toSignal(this.form.controls.contrato.valueChanges, {
    initialValue: '',
  });
  /** Na edição, o valor original já está na soma do contrato e não conta contra ele. */
  private original: { contratoId: string | null; valor: number } | null = null;
  private salvo = false;
  private clienteAlterado = false;

  readonly contratos = computed(() =>
    contratosCabiveis(this.todosContratos(), this.processoEscolhido()),
  );
  readonly contrato = computed(() =>
    this.contratos().find((c) => c.id === this.contratoEscolhido()),
  );
  readonly disponivel = computed(() => {
    const c = this.contrato();
    if (!c) return null;
    const devolvido = this.original?.contratoId === c.id ? this.original.valor : 0;
    return Math.round((c.valorDisponivel + devolvido) * 100) / 100;
  });
  readonly semPermissao = computed(
    () =>
      this.sessao.perfil() !== null &&
      !this.sessao.pode(this.id() ? 'FINANCEIRO_EDITAR' : 'FINANCEIRO_CRIAR'),
  );

  constructor() {
    this.buscaCliente.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => this.sugerirClientes(busca));
    // Trocar o processo pode tirar o contrato escolhido da lista; trocar o contrato muda o limite.
    this.form.controls.processo.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.form.controls.contrato.value && !this.contrato())
        this.form.controls.contrato.setValue('');
    });
    this.form.controls.contrato.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => setTimeout(() => this.form.controls.valor.updateValueAndValidity()));
  }

  ngOnInit(): void {
    const id = this.id();
    if (id) void this.carregar(id);
  }

  async carregar(id = this.id()!): Promise<void> {
    this.estado.set('carregando');
    try {
      const h = await this.api.invoke(buscarHonorario, { id });
      this.original = { contratoId: h.contratoId, valor: h.valor };
      let nome = 'Cliente';
      try {
        nome = (await this.api.invoke(buscarCliente, { id: h.clienteId })).nome;
      } catch {
        // Sem o nome, o vínculo continua.
      }
      this.clienteEscolhido.set({ id: h.clienteId, nome });
      await this.carregarDoCliente(h.clienteId);
      this.form.reset({
        processo: h.processoId,
        tipo: h.tipo,
        valor: h.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        descricao: h.descricao,
        contrato: h.contratoId ?? '',
      });
      this.estado.set('pronto');
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 404 ? 'nao-encontrado' : 'erro');
    }
  }

  async escolherCliente(c: { id: string; nome: string }): Promise<void> {
    this.clienteEscolhido.set({ id: c.id, nome: c.nome });
    this.buscaCliente.setValue('', { emitEvent: false });
    this.sugestoes.set([]);
    this.clienteAlterado = true;
    this.form.patchValue({ processo: '', contrato: '' });
    await this.carregarDoCliente(c.id);
    // Com um processo só, ele já vem escolhido.
    if (this.processos().length === 1) this.form.controls.processo.setValue(this.processos()[0].id);
  }

  tirarCliente(): void {
    this.clienteEscolhido.set(null);
    this.processos.set([]);
    this.todosContratos.set([]);
    this.form.patchValue({ processo: '', contrato: '' });
    this.clienteAlterado = true;
  }

  erro(campo: string): string {
    const erros = this.form.get(campo)?.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required'])
      return campo === 'processo'
        ? 'Escolha o processo.'
        : campo === 'valor'
          ? 'Informe o valor.'
          : 'Informe a descrição.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    if (erros['acimaDoContrato'])
      return `Passa do disponível no contrato (${moeda(this.disponivel() ?? 0)}).`;
    return 'Informe um valor em reais maior que zero, como 6.000,00.';
  }

  async enviar(): Promise<void> {
    if (this.enviando()) return;
    if (!this.clienteEscolhido()) {
      this.aviso.set('Escolha o cliente.');
      this.focar('input[aria-label="Buscar cliente"]');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focar('.ng-invalid input, input.ng-invalid, mat-select.ng-invalid');
      return;
    }
    this.enviando.set(true);
    this.aviso.set(null);
    const v = this.form.getRawValue();
    const body: HonorarioRequest = {
      clienteId: this.clienteEscolhido()!.id,
      processoId: v.processo,
      tipo: v.tipo,
      valor: lerValor(v.valor)!,
      descricao: v.descricao.trim(),
      contratoId: v.contrato || undefined,
    };
    try {
      const id = this.id();
      const salvo = id
        ? await this.api.invoke(alterarHonorario, { id, body })
        : await this.api.invoke(registrarHonorario, { body });
      this.salvo = true;
      this.avisos.open(id ? 'Alterações salvas.' : 'Honorário registrado.', undefined, {
        duration: 5000,
      });
      await this.router.navigate(['/financeiro/honorarios', salvo.id]);
    } catch (erro) {
      const problema = lerProblema(erro);
      if (
        problema.codigo !== 'dados-invalidos' ||
        !aplicarErrosNoFormulario(this.form, problema.campos)
      )
        // Inclui cliente desativado, processo sem o cliente e valor abaixo das contas já geradas.
        this.aviso.set(
          problema.status === 0 || problema.status >= 500
            ? ERRO_DE_REDE
            : (problema.detail ?? ERRO_DE_REDE),
        );
    } finally {
      this.enviando.set(false);
    }
  }

  async podeSair(): Promise<boolean> {
    if (this.salvo || !(this.form.dirty || this.clienteAlterado)) return true;
    const resposta = await confirmar(this.dialog, {
      titulo: this.id() ? 'Sair sem salvar as alterações?' : 'Sair sem registrar o honorário?',
      consequencia: 'O que você preencheu será perdido.',
      rotuloConfirmar: 'Sair sem salvar',
    });
    return resposta === 'confirmar';
  }

  private async carregarDoCliente(clienteId: string): Promise<void> {
    const [processos, contratos] = await Promise.allSettled([
      this.api.invoke(listarProcessosDoCliente, { id: clienteId, size: 100 }),
      this.api.invoke(listarContrato, { clienteId, status: ['VIGENTE'], size: 100 }),
    ]);
    // Processo desativado não recebe honorário.
    this.processos.set(
      processos.status === 'fulfilled'
        ? processos.value.content.filter((p) => p.status !== 'DESATIVADO')
        : [],
    );
    this.todosContratos.set(contratos.status === 'fulfilled' ? contratos.value.content : []);
  }

  private validarValor(c: AbstractControl): ValidationErrors | null {
    if (!String(c.value ?? '').trim()) return null;
    const valor = lerValor(c.value);
    if (valor === null || valor <= 0) return { valor: true };
    const disponivel = this.disponivel?.();
    return disponivel !== null && disponivel !== undefined && valor > disponivel
      ? { acimaDoContrato: true }
      : null;
  }

  private async sugerirClientes(busca: string): Promise<void> {
    const termo = busca.trim();
    if (termo.length < 2) return this.sugestoes.set([]);
    try {
      const pagina = await this.api.invoke(listarCliente, {
        busca: termo,
        situacao: 'ATIVO',
        size: 10,
      });
      if (this.buscaCliente.value.trim() === termo) this.sugestoes.set(pagina.content);
    } catch {
      this.sugestoes.set([]);
    }
  }

  private focar(seletor: string): void {
    setTimeout(() => this.elemento.nativeElement.querySelector<HTMLElement>(seletor)?.focus());
  }
}
