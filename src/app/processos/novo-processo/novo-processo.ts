import { Component, ElementRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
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
import { definirAdvogados } from '../../api/fn/envolvidos-do-processo/definir-advogados';
import { definirClientes } from '../../api/fn/envolvidos-do-processo/definir-clientes';
import { listarEnvolvidos } from '../../api/fn/envolvidos-do-processo/listar-envolvidos';
import { alterarProcesso } from '../../api/fn/processos/alterar-processo';
import { buscarProcesso } from '../../api/fn/processos/buscar-processo';
import { cadastrarProcesso } from '../../api/fn/processos/cadastrar-processo';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { ClienteResponse } from '../../api/models/cliente-response';
import { ProcessoRequest } from '../../api/models/processo-request';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { DocumentoPipe, formatarCnj } from '../../compartilhado/formatos';
import { cnjValidator } from '../../compartilhado/validadores';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

interface Pessoa {
  id: string;
  nome: string;
}

/** "50.000,00", "R$ 50000" ou "50000.5" → número; null se não for um valor em reais. */
export function lerValor(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '');
  if (!t) return null;
  // Com vírgula, ela é o decimal e os pontos são milhar; sem vírgula, o ponto só é decimal se tiver até 2 casas.
  t = t.includes(',')
    ? t.replace(/\./g, '').replace(',', '.')
    : /^\d+\.\d{1,2}$/.test(t)
      ? t
      : t.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}

const valorValidator: ValidatorFn = (c) =>
  !String(c.value ?? '').trim() || lerValor(c.value) !== null ? null : { valor: true };

const formatarValor = (texto: string) =>
  lerValor(texto)?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) ?? texto;

/** Data local de hoje como "aaaa-mm-dd", o formato do <input type="date">. */
const hoje = () => new Date().toLocaleDateString('sv-SE');

/** Novo e editar processo (HU14, HU15), especificados em docs/ux-ui/05-telas/processos.md §2. Com `:id` na rota, edita. Limites iguais aos do ProcessoRequest. */
@Component({
  selector: 'app-novo-processo',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatAutocompleteModule,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    DocumentoPipe,
  ],
  templateUrl: './novo-processo.html',
  styleUrl: './novo-processo.scss',
})
export class NovoProcesso implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly sessao = inject(Sessao);

  /** ?cliente=, vindo de "Novo processo para este cliente" na ficha do cliente. */
  readonly cliente = input<string>();

  private readonly controleCnj = this.fb.control('', [
    Validators.required,
    Validators.maxLength(25),
    cnjValidator,
  ]);

  readonly form = this.fb.group({
    numeroCnj: this.controleCnj,
    classe: ['', Validators.maxLength(150)],
    assunto: ['', Validators.maxLength(200)],
    vara: ['', Validators.maxLength(150)],
    comarca: ['', Validators.maxLength(100)],
    dataDistribuicao: ['', this.dataValidator()],
    valorCausa: ['', valorValidator],
    advogadoIds: this.fb.control<string[]>([]),
  });

  /** Fora do form: o texto da busca não é um dado do processo. */
  readonly buscaCliente = new FormControl('', { nonNullable: true });
  readonly clientes = signal<Pessoa[]>([]);
  readonly sugestoes = signal<ClienteResponse[]>([]);
  /** Quem pode ser advogado: os usuários ativos, ou só a própria pessoa sem USUARIO_VISUALIZAR. */
  readonly usuarios = signal<Pessoa[]>([]);

  /** :id de /processos/:id/editar; ausente no cadastro. */
  readonly id = input<string>();
  readonly editando = computed(() => !!this.id());

  readonly semPermissao = computed(
    () =>
      this.sessao.perfil() !== null &&
      !this.sessao.pode(this.editando() ? 'PROCESSO_EDITAR' : 'PROCESSO_CRIAR'),
  );
  readonly carregamento = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado'>('pronto');
  /** Número que o processo tinha ao abrir a edição, para a trilha. */
  readonly numeroOriginal = signal('');
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);
  /** CNJ recusado por já existir (409), para o link "Abrir processo". */
  readonly cnjExistente = signal('');
  readonly HOJE = hoje();
  private clientesAlterados = false;
  private salvo = false;

  readonly formatarCnj = formatarCnj;
  readonly formatarValor = formatarValor;

  constructor() {
    // A data depende do ano do número: confere de novo quando o número muda.
    this.controleCnj.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.dataDistribuicao.updateValueAndValidity());
    this.buscaCliente.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((busca) => this.sugerirClientes(busca));
  }

  ngOnInit(): void {
    const perfil = this.sessao.perfil();
    if (perfil) {
      this.usuarios.set([{ id: perfil.id, nome: perfil.nome }]);
      if (!this.editando()) this.form.controls.advogadoIds.setValue([perfil.id]);
    }
    if (this.sessao.pode('USUARIO_VISUALIZAR')) void this.carregarUsuarios();
    if (this.editando()) {
      void this.carregar();
      return;
    }
    const cliente = this.cliente();
    if (cliente) void this.preSelecionarCliente(cliente);
  }

  /** Edição: o processo e os envolvidos atuais no formulário, sem marcá-lo como alterado. */
  async carregar(): Promise<void> {
    const id = this.id()!;
    this.carregamento.set('carregando');
    try {
      const [p, envolvidos] = await Promise.all([
        this.api.invoke(buscarProcesso, { id }),
        this.api.invoke(listarEnvolvidos, { id }),
      ]);
      this.numeroOriginal.set(p.numeroCnj);
      this.form.patchValue({
        numeroCnj: formatarCnj(p.numeroCnj),
        classe: p.classe ?? '',
        assunto: p.assunto ?? '',
        vara: p.vara ?? '',
        comarca: p.comarca ?? '',
        dataDistribuicao: p.dataDistribuicao ?? '',
        valorCausa: p.valorCausa === null ? '' : formatarValor(String(p.valorCausa)),
        advogadoIds: envolvidos.advogados.map((a) => a.id),
      });
      // Quem já está no processo continua, mesmo desativado: entra nas opções.
      this.juntarUsuarios(envolvidos.advogados);
      this.clientes.set(envolvidos.clientes.map((c) => ({ id: c.id, nome: c.nome })));
      this.form.markAsPristine();
      this.carregamento.set('pronto');
    } catch (erro) {
      this.carregamento.set(lerProblema(erro).status === 404 ? 'nao-encontrado' : 'erro');
    }
  }

  erro(caminho: string): string {
    const erros = this.form.get(caminho)?.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['jaCadastrado']) return 'Já existe um processo com este número CNJ.';
    if (erros['required']) return 'Informe o número CNJ.';
    if (erros['cnj']) return 'Número CNJ inválido: confira os 20 dígitos.';
    if (erros['futura']) return 'A data de distribuição não pode estar no futuro.';
    if (erros['anteriorAoAno'])
      return `A data de distribuição não pode ser anterior a ${erros['anteriorAoAno']}, o ano do número.`;
    if (erros['valor']) return 'Informe o valor em reais, como 50.000,00.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    return '';
  }

  /** Pontua ao sair do campo, só quando o valor é válido. */
  formatar(caminho: string, formato: (valor: string) => string): void {
    const controle = this.form.get(caminho);
    if (controle?.valid && controle.value) controle.setValue(formato(controle.value));
  }

  adicionarCliente(cliente: ClienteResponse): void {
    if (!this.clientes().some((c) => c.id === cliente.id))
      this.clientes.update((lista) => [...lista, { id: cliente.id, nome: cliente.nome }]);
    this.clientesAlterados = true;
    this.buscaCliente.setValue('');
    this.sugestoes.set([]);
  }

  removerCliente(cliente: Pessoa): void {
    this.clientes.update((lista) => lista.filter((c) => c.id !== cliente.id));
    this.clientesAlterados = true;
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
      const id = this.id();
      const processo = id
        ? await this.api.invoke(alterarProcesso, { id, body: this.corpo() })
        : await this.api.invoke(cadastrarProcesso, { body: this.corpo() });
      this.salvo = true;
      const falhas = await this.vincular(processo.id);
      const feito = id ? 'Alterações salvas' : 'Processo cadastrado';
      this.avisos.open(
        falhas.length
          ? `${feito}, mas não foi possível vincular ${falhas.join(' e ')}. Tente de novo em Editar.`
          : `${feito}.`,
        undefined,
        { duration: falhas.length ? 10000 : 5000 },
      );
      // Com falha no vínculo, abre direto nos envolvidos para a pessoa ver o que faltou.
      await this.router.navigate(
        ['/processos', processo.id],
        falhas.length ? { queryParams: { aba: 'envolvidos' } } : {},
      );
    } catch (erro) {
      this.tratarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  /** Para o canDeactivate: só pergunta se há algo preenchido e não salvo. */
  async podeSair(): Promise<boolean> {
    if (this.salvo || !(this.form.dirty || this.clientesAlterados)) return true;
    const resposta = await confirmar(this.dialog, {
      titulo: this.editando() ? 'Sair sem salvar as alterações?' : 'Sair sem cadastrar o processo?',
      consequencia: this.editando()
        ? 'As alterações feitas serão perdidas.'
        : 'O que você preencheu será perdido.',
      rotuloConfirmar: 'Sair sem salvar',
    });
    return resposta === 'confirmar';
  }

  /**
   * Clientes e advogados vão em chamadas separadas, depois do 201/200; o processo fica salvo mesmo
   * se falharem. No cadastro, só se houver algum; na edição, só se mudou (a lista vazia desvincula todos).
   */
  private async vincular(id: string): Promise<string[]> {
    const clienteIds = this.clientes().map((c) => c.id);
    const advogadoIds = this.form.controls.advogadoIds.value;
    const enviarClientes = this.editando() ? this.clientesAlterados : clienteIds.length > 0;
    const enviarAdvogados = this.editando()
      ? this.form.controls.advogadoIds.dirty
      : advogadoIds.length > 0;
    const [clientes, advogados] = await Promise.allSettled([
      enviarClientes && this.api.invoke(definirClientes, { id, body: { clienteIds } }),
      enviarAdvogados && this.api.invoke(definirAdvogados, { id, body: { advogadoIds } }),
    ]);
    return [
      ...(clientes.status === 'rejected' ? ['os clientes'] : []),
      ...(advogados.status === 'rejected' ? ['os advogados'] : []),
    ];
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
      // Descarta a resposta de uma busca que já mudou.
      if (this.buscaCliente.value.trim() === termo) this.sugestoes.set(pagina.content);
    } catch {
      this.sugestoes.set([]);
    }
  }

  private async preSelecionarCliente(id: string): Promise<void> {
    try {
      const cliente = await this.api.invoke(buscarCliente, { id });
      if (cliente.ativo) this.clientes.set([{ id: cliente.id, nome: cliente.nome }]);
    } catch {
      // Sem o cliente pré-selecionado, a busca continua disponível.
    }
  }

  private async carregarUsuarios(): Promise<void> {
    try {
      // shortcut: uma página de 200 usuários; paginar se um escritório passar disso.
      const pagina = await this.api.invoke(listarUsuario, { size: 200, sort: ['nome'] });
      this.juntarUsuarios(pagina.content.filter((u) => u.ativo));
    } catch {
      // Ficam só a própria pessoa e os advogados atuais como opção.
    }
  }

  /** Acrescenta às opções de advogado quem ainda não está nelas, em ordem de nome. */
  private juntarUsuarios(novos: Pessoa[]): void {
    this.usuarios.update((atuais) => {
      const ids = new Set(atuais.map((u) => u.id));
      return [
        ...atuais,
        ...novos.filter((u) => !ids.has(u.id)).map(({ id, nome }) => ({ id, nome })),
      ].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    });
  }

  /** Não futura, nem anterior ao ano do número (o backend recusa os dois). */
  private dataValidator(): ValidatorFn {
    return (c) => {
      const data: string = c.value ?? '';
      if (!data) return null;
      if (data > hoje()) return { futura: true };
      const digitos = (this.controleCnj?.value ?? '').replace(/\D/g, '');
      const ano = digitos.length === 20 ? digitos.slice(9, 13) : '';
      return ano && data.slice(0, 4) < ano ? { anteriorAoAno: ano } : null;
    };
  }

  private corpo(): ProcessoRequest {
    const v = this.form.getRawValue();
    const texto = (valor: string) => valor.trim() || undefined;
    return {
      numeroCnj: v.numeroCnj.replace(/\D/g, ''),
      classe: texto(v.classe),
      assunto: texto(v.assunto),
      vara: texto(v.vara),
      comarca: texto(v.comarca),
      dataDistribuicao: v.dataDistribuicao || undefined,
      valorCausa: lerValor(v.valorCausa) ?? undefined,
    };
  }

  private tratarErro(erro: unknown): void {
    const problema = lerProblema(erro);
    if (problema.codigo === 'numero-cnj-ja-cadastrado' || problema.status === 409) {
      this.cnjExistente.set(formatarCnj(this.controleCnj.value));
      this.controleCnj.setErrors({ jaCadastrado: true });
      this.controleCnj.markAsTouched();
      this.focarPrimeiroInvalido();
    } else if (
      problema.codigo === 'dados-invalidos' &&
      aplicarErrosNoFormulario(this.form, problema.campos)
    ) {
      this.focarPrimeiroInvalido();
    } else if (problema.codigo === 'limite-do-plano') {
      this.aviso.set(
        `${problema.detail ?? 'O plano do escritório chegou ao limite de processos.'} ` +
          'Só excluir processos sem uso libera vaga; desativar não libera.',
      );
    } else if (problema.status === 403) {
      this.aviso.set(
        `Você não tem permissão para ${this.editando() ? 'editar' : 'cadastrar'} processos.`,
      );
    } else {
      this.aviso.set(
        problema.status === 0 || problema.status >= 500
          ? ERRO_DE_REDE
          : (problema.detail ?? ERRO_DE_REDE),
      );
    }
  }

  private focarPrimeiroInvalido(): void {
    setTimeout(() =>
      this.elemento.nativeElement.querySelector<HTMLElement>('input.ng-invalid')?.focus(),
    );
  }
}
