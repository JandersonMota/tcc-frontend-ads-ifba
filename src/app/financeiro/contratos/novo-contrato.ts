import { Component, ElementRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
import { alterarContrato } from '../../api/fn/financeiro/alterar-contrato';
import { buscarContrato } from '../../api/fn/financeiro/buscar-contrato';
import { registrarContrato } from '../../api/fn/financeiro/registrar-contrato';
import { listarProcessosDoCliente } from '../../api/fn/processos/listar-processos-do-cliente';
import { ClienteResponse } from '../../api/models/cliente-response';
import { ContratoRequest } from '../../api/models/contrato-request';
import { ProcessoResponse } from '../../api/models/processo-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { DocumentoPipe, lerValor, moeda } from '../../compartilhado/formatos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

/** Novo e editar contrato (T27, HU31), em docs/ux-ui/05-telas/financeiro.md §4. */
@Component({
  selector: 'app-novo-contrato',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    DocumentoPipe,
  ],
  templateUrl: './novo-contrato.html',
  styleUrl: '../honorarios/honorarios.scss',
})
export class NovoContrato implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly sessao = inject(Sessao);

  /** /:id/editar. */
  readonly id = input<string>();

  /** Na edição, o que já está em honorários: o valor não fica abaixo disso. */
  readonly emHonorarios = signal(0);
  readonly form = this.fb.group({
    processo: [''],
    objeto: ['', [Validators.required, Validators.maxLength(500)]],
    valor: ['', [Validators.required, (c: AbstractControl) => this.validarValor(c)]],
    inicio: [new Date().toLocaleDateString('sv-SE'), Validators.required],
    fim: ['', (c: AbstractControl) => this.validarFim(c)],
  });
  readonly buscaCliente = new FormControl('', { nonNullable: true });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado' | 'fechado'>(
    'pronto',
  );
  readonly clienteEscolhido = signal<{ id: string; nome: string } | null>(null);
  readonly sugestoes = signal<ClienteResponse[]>([]);
  readonly processos = signal<ProcessoResponse[]>([]);
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);
  readonly moeda = moeda;
  /** Com honorários, a API não deixa trocar cliente nem processo. */
  readonly travado = computed(() => this.emHonorarios() > 0);
  readonly semPermissao = computed(
    () =>
      this.sessao.perfil() !== null &&
      !this.sessao.pode(this.id() ? 'FINANCEIRO_EDITAR' : 'FINANCEIRO_CRIAR'),
  );
  private salvo = false;
  private clienteAlterado = false;

  constructor() {
    this.buscaCliente.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => this.sugerirClientes(busca));
    this.form.controls.inicio.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => setTimeout(() => this.form.controls.fim.updateValueAndValidity()));
  }

  ngOnInit(): void {
    const id = this.id();
    if (id) void this.carregar(id);
  }

  async carregar(id = this.id()!): Promise<void> {
    this.estado.set('carregando');
    try {
      const c = await this.api.invoke(buscarContrato, { id });
      if (c.status !== 'VIGENTE') return this.estado.set('fechado');
      this.emHonorarios.set(c.valorHonorarios);
      let nome = 'Cliente';
      try {
        nome = (await this.api.invoke(buscarCliente, { id: c.clienteId })).nome;
      } catch {
        // Sem o nome, o vínculo continua.
      }
      this.clienteEscolhido.set({ id: c.clienteId, nome });
      await this.carregarProcessos(c.clienteId);
      this.form.reset({
        processo: c.processoId ?? '',
        objeto: c.objeto,
        valor: c.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        inicio: c.inicio,
        fim: c.fim ?? '',
      });
      if (this.travado()) this.form.controls.processo.disable();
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
    this.form.patchValue({ processo: '' });
    await this.carregarProcessos(c.id);
  }

  tirarCliente(): void {
    this.clienteEscolhido.set(null);
    this.processos.set([]);
    this.form.patchValue({ processo: '' });
    this.clienteAlterado = true;
  }

  erro(campo: string): string {
    const erros = this.form.get(campo)?.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required'])
      return campo === 'objeto'
        ? 'Informe o objeto do contrato.'
        : campo === 'valor'
          ? 'Informe o valor.'
          : 'Informe o início.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    if (erros['antesDoInicio']) return 'O fim não pode ser antes do início.';
    if (erros['abaixoDosHonorarios'])
      return `Os honorários deste contrato já somam ${moeda(this.emHonorarios())}.`;
    return 'Informe um valor em reais maior que zero, como 12.000,00.';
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
      this.focar('.ng-invalid input, input.ng-invalid');
      return;
    }
    this.enviando.set(true);
    this.aviso.set(null);
    const v = this.form.getRawValue();
    const body: ContratoRequest = {
      clienteId: this.clienteEscolhido()!.id,
      processoId: v.processo || undefined,
      objeto: v.objeto.trim(),
      valor: lerValor(v.valor)!,
      inicio: v.inicio,
      fim: v.fim || undefined,
    };
    try {
      const id = this.id();
      const salvo = id
        ? await this.api.invoke(alterarContrato, { id, body })
        : await this.api.invoke(registrarContrato, { body });
      this.salvo = true;
      this.avisos.open(id ? 'Alterações salvas.' : 'Contrato registrado.', undefined, {
        duration: 5000,
      });
      await this.router.navigate(['/financeiro/contratos', salvo.id]);
    } catch (erro) {
      const problema = lerProblema(erro);
      if (
        problema.codigo !== 'dados-invalidos' ||
        !aplicarErrosNoFormulario(this.form, problema.campos)
      )
        // Inclui cliente desativado e processo sem o cliente.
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
      titulo: this.id() ? 'Sair sem salvar as alterações?' : 'Sair sem registrar o contrato?',
      consequencia: 'O que você preencheu será perdido.',
      rotuloConfirmar: 'Sair sem salvar',
    });
    return resposta === 'confirmar';
  }

  private async carregarProcessos(clienteId: string): Promise<void> {
    try {
      const pagina = await this.api.invoke(listarProcessosDoCliente, { id: clienteId, size: 100 });
      // Processo desativado não recebe contrato.
      this.processos.set(pagina.content.filter((p) => p.status !== 'DESATIVADO'));
    } catch {
      this.processos.set([]);
    }
  }

  private validarValor(c: AbstractControl): ValidationErrors | null {
    if (!String(c.value ?? '').trim()) return null;
    const valor = lerValor(c.value);
    if (valor === null || valor <= 0) return { valor: true };
    return valor < this.emHonorarios() ? { abaixoDosHonorarios: true } : null;
  }

  private validarFim(c: AbstractControl): ValidationErrors | null {
    const inicio = c.parent?.get('inicio')?.value;
    return c.value && inicio && c.value < inicio ? { antesDoInicio: true } : null;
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
