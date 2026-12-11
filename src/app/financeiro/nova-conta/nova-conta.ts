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
import { alterarContaPagar } from '../../api/fn/financeiro/alterar-conta-pagar';
import { alterarContaReceber } from '../../api/fn/financeiro/alterar-conta-receber';
import { buscarContaPagar } from '../../api/fn/financeiro/buscar-conta-pagar';
import { buscarContaReceber } from '../../api/fn/financeiro/buscar-conta-receber';
import { classificarContaPagar } from '../../api/fn/financeiro/classificar-conta-pagar';
import { classificarContaReceber } from '../../api/fn/financeiro/classificar-conta-receber';
import { criarCategoria } from '../../api/fn/financeiro/criar-categoria';
import { listarCategoria } from '../../api/fn/financeiro/listar-categoria';
import { listarCentroCusto } from '../../api/fn/financeiro/listar-centro-custo';
import { listarContaReceber } from '../../api/fn/financeiro/listar-conta-receber';
import { listarHonorario } from '../../api/fn/financeiro/listar-honorario';
import { parcelarPagar } from '../../api/fn/financeiro/parcelar-pagar';
import { parcelarReceber } from '../../api/fn/financeiro/parcelar-receber';
import { registrarContaPagar } from '../../api/fn/financeiro/registrar-conta-pagar';
import { registrarContaReceber } from '../../api/fn/financeiro/registrar-conta-receber';
import { CategoriaResponse } from '../../api/models/categoria-response';
import { CentroCustoResponse } from '../../api/models/centro-custo-response';
import { ClienteResponse } from '../../api/models/cliente-response';
import { ContaPagarResponse } from '../../api/models/conta-pagar-response';
import { ContaReceberResponse } from '../../api/models/conta-receber-response';
import { HonorarioResponse } from '../../api/models/honorario-response';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { DocumentoPipe, lerValor, moeda } from '../../compartilhado/formatos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';
import { TipoConta } from '../contas/registrar-pagamento';

type Conta = ContaReceberResponse | ContaPagarResponse;

/** Quanto do honorário ainda não virou conta: valor menos as contas não canceladas (exceto a que está sendo editada). */
export function disponivelNoHonorario(
  honorario: number,
  contas: { id: string; valor: number; status: string }[],
  editando?: string,
): number {
  const cobrado = contas
    .filter((c) => c.status !== 'CANCELADA' && c.id !== editando)
    .reduce((t, c) => t + c.valor, 0);
  return Math.round((honorario - cobrado) * 100) / 100;
}

/** Prévia do parcelamento com a regra da API: centavos de sobra na 1ª parcela, vencimento mensal (31/01 → 28/02 → 31/03). */
export function parcelasDe(total: number, quantidade: number, primeiro: string, descricao: string) {
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / quantidade);
  const [a, m, d] = primeiro.split('-').map(Number);
  return Array.from({ length: quantidade }, (_, i) => {
    const ultimoDia = new Date(Date.UTC(a, m + i, 0)).getUTCDate();
    const vencimento = new Date(Date.UTC(a, m - 1 + i, Math.min(d, ultimoDia)));
    return {
      numero: i + 1,
      descricao: `${descricao} (${i + 1}/${quantidade})`,
      vencimento: vencimento.toISOString().slice(0, 10),
      valor: (base + (i === 0 ? centavos % quantidade : 0)) / 100,
    };
  });
}

const valorPositivo = (c: AbstractControl): ValidationErrors | null => {
  if (!String(c.value ?? '').trim()) return null;
  const valor = lerValor(c.value);
  return valor !== null && valor > 0 ? null : { valor: true };
};

/** Nova e editar conta a receber ou a pagar (T24), em docs/ux-ui/05-telas/financeiro.md §3. */
@Component({
  selector: 'app-nova-conta',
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
  templateUrl: './nova-conta.html',
  styleUrl: './nova-conta.scss',
})
export class NovaConta implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly sessao = inject(Sessao);

  /** Dos dados da rota. */
  readonly tipo = input<TipoConta>('receber');
  /** /:id/editar. */
  readonly id = input<string>();
  /** ?cliente=, vindo da ficha do cliente. */
  readonly cliente = input<string>();
  /** ?honorario=, vindo da ficha do honorário (com ?cliente=). */
  readonly honorario = input<string>();
  /** ?parcelar=N, vindo do botão Parcelar da lista. */
  readonly parcelar = input<string>();

  readonly form = this.fb.group({
    fornecedor: ['', Validators.maxLength(200)],
    descricao: ['', [Validators.required, Validators.maxLength(500)]],
    valor: [
      '',
      [
        Validators.required,
        valorPositivo,
        (c: AbstractControl) => this.cabeNoHonorario(c),
        (c: AbstractControl) => this.cabeNasParcelas(c),
      ],
    ],
    vencimento: ['', Validators.required],
    honorario: [''],
    categoria: [''],
    centroCusto: [''],
    parcelas: [1, [Validators.required, Validators.min(1), Validators.max(120)]],
  });
  private readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  /** 1 na edição e na conta única; 2 a 120 ao parcelar. */
  readonly quantidade = computed(() => {
    const n = Number(this.valores().parcelas);
    return this.id() || !Number.isInteger(n) || n < 2 || n > 120 ? 1 : n;
  });
  readonly previa = computed(() => {
    const v = this.valores();
    const total = lerValor(v.valor ?? '');
    const n = this.quantidade();
    return n > 1 && total && Math.round(total * 100) >= n && v.vencimento
      ? parcelasDe(total, n, v.vencimento, v.descricao?.trim() || 'Parcela')
      : [];
  });
  readonly buscaCliente = new FormControl('', { nonNullable: true });
  readonly novaCategoria = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(100)],
  });

  readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado'>('pronto');
  readonly conta = signal<Conta | null>(null);
  readonly clienteEscolhido = signal<{ id: string; nome: string } | null>(null);
  readonly sugestoes = signal<ClienteResponse[]>([]);
  readonly honorarios = signal<HonorarioResponse[]>([]);
  readonly disponivel = signal<number | null>(null);
  readonly categorias = signal<CategoriaResponse[]>([]);
  readonly centros = signal<CentroCustoResponse[]>([]);
  readonly criandoCategoria = signal(false);
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);
  readonly moeda = moeda;
  private salvo = false;
  private clienteAlterado = false;

  readonly receber = computed(() => this.tipo() === 'receber');
  readonly rotulo = computed(() => (this.receber() ? 'conta a receber' : 'conta a pagar'));
  readonly lista = computed(() =>
    this.receber() ? '/financeiro/a-receber' : '/financeiro/a-pagar',
  );
  /** Paga ou cancelada só muda a classificação (categoria e centro de custo). */
  readonly soClassificacao = computed(() => {
    const status = this.conta()?.status;
    return status === 'PAGA' || status === 'CANCELADA';
  });
  /** Parcela mantém o cliente e o honorário (HU31). */
  readonly parcela = computed(() => !!this.conta()?.parcelamentoId);
  readonly semPermissao = computed(
    () =>
      this.sessao.perfil() !== null &&
      !this.sessao.pode(this.id() ? 'FINANCEIRO_EDITAR' : 'FINANCEIRO_CRIAR'),
  );
  honorarioEscolhido(): HonorarioResponse | undefined {
    return this.honorarios().find((h) => h.id === this.form.controls.honorario.value);
  }

  constructor() {
    this.buscaCliente.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => this.sugerirClientes(busca));
    this.form.controls.honorario.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((id) => this.calcularDisponivel(id));
    this.form.controls.parcelas.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => setTimeout(() => this.form.controls.valor.updateValueAndValidity()));
  }

  ngOnInit(): void {
    const tipo = this.receber() ? 'RECEITA' : 'DESPESA';
    // Categoria e centro de custo são opcionais: sem eles, os selects ficam vazios.
    this.api.invoke(listarCategoria, { tipo }).then(
      (l) => this.categorias.set(l),
      () => undefined,
    );
    this.api.invoke(listarCentroCusto, {}).then(
      (l) => this.centros.set(l),
      () => undefined,
    );
    const id = this.id();
    const parcelar = Number(this.parcelar());
    if (!id && Number.isInteger(parcelar) && parcelar >= 2 && parcelar <= 120)
      this.form.controls.parcelas.setValue(parcelar);
    if (id) void this.carregar(id);
    else if (this.receber() && this.cliente())
      void this.api
        .invoke(buscarCliente, { id: this.cliente()! })
        .then(async (c) => {
          if (!c.ativo) return;
          await this.escolherCliente(c, false);
          const honorario = this.honorario();
          if (honorario && this.honorarios().some((h) => h.id === honorario))
            this.form.controls.honorario.setValue(honorario);
        })
        .catch(() => undefined);
  }

  async carregar(id = this.id()!): Promise<void> {
    this.estado.set('carregando');
    try {
      const conta = this.receber()
        ? await this.api.invoke(buscarContaReceber, { id })
        : await this.api.invoke(buscarContaPagar, { id });
      this.conta.set(conta);
      this.form.reset({
        fornecedor: 'fornecedor' in conta ? conta.fornecedor : '',
        descricao: conta.descricao,
        valor: conta.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        vencimento: conta.vencimento.slice(0, 10),
        honorario: 'honorarioId' in conta ? (conta.honorarioId ?? '') : '',
        categoria: conta.categoriaId ?? '',
        centroCusto: conta.centroCustoId ?? '',
      });
      if (conta.parcelamentoId) this.form.controls.honorario.disable();
      if ('clienteId' in conta) {
        let nome = 'Cliente';
        try {
          nome = (await this.api.invoke(buscarCliente, { id: conta.clienteId })).nome;
        } catch {
          // Sem o nome, o vínculo continua.
        }
        this.clienteEscolhido.set({ id: conta.clienteId, nome });
        await this.carregarHonorarios(conta.clienteId);
      }
      this.estado.set('pronto');
    } catch (erro) {
      this.estado.set(lerProblema(erro).status === 404 ? 'nao-encontrado' : 'erro');
    }
  }

  escolherCliente(c: { id: string; nome: string }, alterou = true): Promise<void> {
    this.clienteEscolhido.set({ id: c.id, nome: c.nome });
    this.buscaCliente.setValue('', { emitEvent: false });
    this.sugestoes.set([]);
    this.form.controls.honorario.setValue('');
    if (alterou) this.clienteAlterado = true;
    return this.carregarHonorarios(c.id);
  }

  tirarCliente(): void {
    this.clienteEscolhido.set(null);
    this.honorarios.set([]);
    this.form.controls.honorario.setValue('');
    this.clienteAlterado = true;
  }

  async criarCategoria(): Promise<void> {
    if (this.novaCategoria.invalid) {
      this.novaCategoria.markAsTouched();
      return;
    }
    try {
      const categoria = await this.api.invoke(criarCategoria, {
        body: {
          nome: this.novaCategoria.value.trim(),
          tipo: this.receber() ? 'RECEITA' : 'DESPESA',
        },
      });
      this.categorias.update((l) => [...l, categoria].sort((a, b) => a.nome.localeCompare(b.nome)));
      this.form.controls.categoria.setValue(categoria.id);
      this.form.controls.categoria.markAsDirty();
      this.novaCategoria.reset();
      this.criandoCategoria.set(false);
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      this.novaCategoria.setErrors({
        servidor:
          status === 409
            ? 'Já existe uma categoria com este nome.'
            : status === 0 || status >= 500
              ? ERRO_DE_REDE
              : (detail ?? ERRO_DE_REDE),
      });
    }
  }

  erro(campo: string): string {
    const erros = this.form.get(campo)?.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required'])
      return campo === 'fornecedor'
        ? 'Informe o fornecedor.'
        : campo === 'vencimento'
          ? 'Informe o vencimento.'
          : campo === 'valor'
            ? 'Informe o valor.'
            : 'Informe a descrição.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    if (erros['acimaDoHonorario'])
      return `Passa do que ainda cabe no honorário (${moeda(this.disponivel() ?? 0)}).`;
    if (erros['valor']) return 'Informe um valor em reais maior que zero, como 1.500,00.';
    if (erros['poucoParaAsParcelas']) return 'O valor não dá ao menos R$ 0,01 por parcela.';
    if (erros['min'] || erros['max']) return 'De 1 a 120 parcelas.';
    return '';
  }

  async enviar(): Promise<void> {
    if (this.enviando()) return;
    if (!this.soClassificacao()) {
      if (!this.receber()) this.form.controls.fornecedor.addValidators(Validators.required);
      this.form.controls.fornecedor.updateValueAndValidity();
      if (this.receber() && !this.clienteEscolhido()) {
        this.aviso.set('Escolha o cliente.');
        this.focar('input[aria-label="Buscar cliente"]');
        return;
      }
      if (this.form.invalid) {
        this.form.markAllAsTouched();
        this.focar('input.ng-invalid, textarea.ng-invalid');
        return;
      }
    }
    this.enviando.set(true);
    this.aviso.set(null);
    try {
      const salva = await this.salvar();
      this.salvo = true;
      this.avisos.open(
        this.id()
          ? 'Alterações salvas.'
          : this.quantidade() > 1
            ? `${this.quantidade()} contas criadas.`
            : `${this.receber() ? 'Conta a receber' : 'Conta a pagar'} registrada.`,
        undefined,
        { duration: 5000 },
      );
      await this.router.navigate([this.lista(), salva.id]);
    } catch (erro) {
      this.tratarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  async podeSair(): Promise<boolean> {
    if (this.salvo || !(this.form.dirty || this.clienteAlterado)) return true;
    const resposta = await confirmar(this.dialog, {
      titulo: this.id()
        ? 'Sair sem salvar as alterações?'
        : `Sair sem registrar a ${this.rotulo()}?`,
      consequencia: 'O que você preencheu será perdido.',
      rotuloConfirmar: 'Sair sem salvar',
    });
    return resposta === 'confirmar';
  }

  private cabeNasParcelas(c: AbstractControl): ValidationErrors | null {
    const valor = lerValor(c.value ?? '');
    const n = Number(this.form?.controls.parcelas.value ?? 1);
    return valor && !this.id() && n >= 2 && Math.round(valor * 100) < n
      ? { poucoParaAsParcelas: true }
      : null;
  }

  private async salvar(): Promise<Conta> {
    const v = this.form.getRawValue();
    const classificacao = {
      categoriaId: v.categoria || undefined,
      centroCustoId: v.centroCusto || undefined,
    };
    const id = this.id();
    if (id && this.soClassificacao())
      return this.receber()
        ? this.api.invoke(classificarContaReceber, { id, body: classificacao })
        : this.api.invoke(classificarContaPagar, { id, body: classificacao });
    const base = {
      ...classificacao,
      descricao: v.descricao.trim(),
      valor: lerValor(v.valor)!,
      vencimento: v.vencimento,
    };
    const parcelas = this.quantidade();
    if (parcelas > 1) {
      // Abre a 1ª parcela; dela se chega às outras.
      const parcelamento = {
        ...classificacao,
        descricao: base.descricao,
        valorTotal: base.valor,
        primeiroVencimento: base.vencimento,
        parcelas,
      };
      const feito = this.receber()
        ? await this.api.invoke(parcelarReceber, {
            body: {
              ...parcelamento,
              clienteId: this.clienteEscolhido()!.id,
              honorarioId: v.honorario || undefined,
            },
          })
        : await this.api.invoke(parcelarPagar, {
            body: { ...parcelamento, fornecedor: v.fornecedor.trim() },
          });
      return feito.parcelas[0];
    }
    if (this.receber()) {
      const body = {
        ...base,
        clienteId: this.clienteEscolhido()!.id,
        honorarioId: v.honorario || undefined,
      };
      return id
        ? this.api.invoke(alterarContaReceber, { id, body })
        : this.api.invoke(registrarContaReceber, { body });
    }
    const body = { ...base, fornecedor: v.fornecedor.trim() };
    return id
      ? this.api.invoke(alterarContaPagar, { id, body })
      : this.api.invoke(registrarContaPagar, { body });
  }

  private async carregarHonorarios(clienteId: string): Promise<void> {
    try {
      const pagina = await this.api.invoke(listarHonorario, { clienteId, size: 100 });
      this.honorarios.set(pagina.content);
      void this.calcularDisponivel(this.form.controls.honorario.value);
    } catch {
      this.honorarios.set([]);
    }
  }

  /** "Honorário de R$ 6.000,00: R$ 2.000,00 ainda não cobrados." e o limite do valor. */
  private async calcularDisponivel(honorarioId: string): Promise<void> {
    this.disponivel.set(null);
    const honorario = this.honorarios().find((h) => h.id === honorarioId);
    if (honorario) {
      try {
        const pagina = await this.api.invoke(listarContaReceber, { honorarioId, size: 200 });
        if (this.form.controls.honorario.value === honorarioId)
          this.disponivel.set(disponivelNoHonorario(honorario.valor, pagina.content, this.id()));
      } catch {
        // Sem a soma, a API continua recusando o que passar do honorário.
      }
    }
    this.form.controls.valor.updateValueAndValidity();
  }

  private cabeNoHonorario(c: AbstractControl): ValidationErrors | null {
    const disponivel = this.disponivel?.();
    const valor = lerValor(c.value ?? '');
    return disponivel !== null && disponivel !== undefined && valor !== null && valor > disponivel
      ? { acimaDoHonorario: true }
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

  private tratarErro(erro: unknown): void {
    const problema = lerProblema(erro);
    if (
      problema.codigo === 'dados-invalidos' &&
      aplicarErrosNoFormulario(this.form, problema.campos)
    ) {
      this.focar('input.ng-invalid, textarea.ng-invalid');
    } else if (problema.status === 403) {
      this.aviso.set('Você não tem permissão para fazer isso no financeiro.');
    } else {
      // Inclui conta não editável, cliente desativado e honorário estourado.
      this.aviso.set(
        problema.status === 0 || problema.status >= 500
          ? ERRO_DE_REDE
          : (problema.detail ?? ERRO_DE_REDE),
      );
    }
  }

  private focar(seletor: string): void {
    setTimeout(() => this.elemento.nativeElement.querySelector<HTMLElement>(seletor)?.focus());
  }
}
