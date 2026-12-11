import { Component, ElementRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { cadastrarCliente } from '../../api/fn/clientes/cadastrar-cliente';
import { ClienteRequest } from '../../api/models/cliente-request';
import { confirmar } from '../../compartilhado/confirmacao';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { formatarDocumento, formatarTelefone } from '../../compartilhado/formatos';
import { ESTADO_CIVIL } from '../../compartilhado/rotulos';
import {
  cepValidator,
  documentoValidator,
  semPontuacao,
  telefoneValidator,
} from '../../compartilhado/validadores';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

type Tipo = 'PF' | 'PJ';

const UFS =
  'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const MAXIMO_TELEFONES = 5;

/** Novo cliente (HU13), especificado em docs/ux-ui/05-telas/clientes.md §2. Limites iguais aos do ClienteRequest. */
@Component({
  selector: 'app-novo-cliente',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './novo-cliente.html',
  styleUrl: './novo-cliente.scss',
})
export class NovoCliente implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly avisos = inject(MatSnackBar);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly sessao = inject(Sessao);

  /** ?nome=, vindo de "Cadastrar cliente “termo”" na lista. */
  readonly nome = input<string>();

  /** Fora do grupo para o validador do documento poder lê-lo (o grupo ainda não existe quando ele roda). */
  private readonly controleTipo = this.fb.control<Tipo>('PF');

  readonly form = this.fb.group({
    tipo: this.controleTipo,
    nome: ['', [Validators.required, Validators.maxLength(200)]],
    documento: [
      '',
      [
        Validators.required,
        Validators.maxLength(20),
        documentoValidator(() => this.controleTipo.value),
      ],
    ],
    telefones: this.fb.array([this.novoTelefone()]),
    email: ['', [Validators.email, Validators.maxLength(254)]],
    qualificacao: this.fb.group({
      nacionalidade: ['', Validators.maxLength(60)],
      estadoCivil: this.fb.control<ClienteRequest['estadoCivil'] | ''>(''),
      profissao: ['', Validators.maxLength(100)],
    }),
    endereco: this.fb.group({
      cep: ['', cepValidator],
      logradouro: ['', Validators.maxLength(200)],
      numero: ['', Validators.maxLength(20)],
      complemento: ['', Validators.maxLength(100)],
      bairro: ['', Validators.maxLength(100)],
      cidade: ['', Validators.maxLength(100)],
      uf: [''],
    }),
  });

  readonly tipo = toSignal(this.form.controls.tipo.valueChanges, { initialValue: 'PF' as Tipo });
  readonly semPermissao = computed(
    () => this.sessao.perfil() !== null && !this.sessao.pode('CLIENTE_CRIAR'),
  );
  readonly enviando = signal(false);
  readonly aviso = signal<string | null>(null);
  readonly qualificacaoAberta = signal(false);
  readonly enderecoAberto = signal(false);
  /** Documento recusado por já existir (409), para o link "Abrir cadastro". */
  readonly documentoExistente = signal('');
  private salvo = false;

  readonly UFS = UFS;
  readonly ESTADOS_CIVIS = Object.entries(ESTADO_CIVIL);
  readonly MAXIMO_TELEFONES = MAXIMO_TELEFONES;

  constructor() {
    this.form.controls.tipo.valueChanges.pipe(takeUntilDestroyed()).subscribe((tipo) => {
      // Mesmo campo, outra regra: o documento digitado fica e é conferido de novo.
      this.form.controls.documento.updateValueAndValidity();
      // Qualificação é só de PF (a API recusa em PJ): desabilitada, não bloqueia nem vai no envio.
      const qualificacao = this.form.controls.qualificacao;
      if (tipo === 'PJ') qualificacao.disable();
      else qualificacao.enable();
    });
  }

  ngOnInit(): void {
    const nome = this.nome()?.trim();
    if (nome) this.form.controls.nome.setValue(nome);
  }

  get telefones() {
    return this.form.controls.telefones;
  }

  qualificacaoPreenchida(): boolean {
    return Object.values(this.form.controls.qualificacao.getRawValue()).some(Boolean);
  }

  erro(caminho: string): string {
    const erros = this.form.get(caminho)?.errors ?? {};
    const doc = this.tipo() === 'PF' ? 'CPF' : 'CNPJ';
    if (erros['servidor']) return erros['servidor'];
    if (erros['jaCadastrado'])
      return `Já existe um cliente com este ${doc} no escritório (inclusive entre os desativados).`;
    if (erros['required']) {
      if (caminho === 'nome')
        return this.tipo() === 'PF' ? 'Informe o nome.' : 'Informe a razão social.';
      if (caminho === 'documento') return `Informe o ${doc}.`;
      return 'Informe o telefone com DDD.';
    }
    if (erros['documento'])
      return this.tipo() === 'PF'
        ? 'CPF inválido: confira os 11 dígitos.'
        : 'CNPJ inválido: confira os 14 caracteres.';
    if (erros['telefone']) return 'Informe o telefone com DDD, como (71) 99999-0000.';
    if (erros['email']) return 'Informe um e-mail válido, como nome@exemplo.com.br.';
    if (erros['cep']) return 'O CEP tem 8 dígitos.';
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    return '';
  }

  /** Pontua ao sair do campo (não enquanto a pessoa digita), só quando o valor é válido. */
  formatar(caminho: string, formato: (valor: string) => string): void {
    const controle = this.form.get(caminho);
    if (controle?.valid && controle.value) controle.setValue(formato(controle.value));
  }

  readonly formatarDocumento = formatarDocumento;
  readonly formatarTelefone = formatarTelefone;
  readonly formatarCep = (cep: string) => cep.replace(/\D/g, '').replace(/(\d{5})(\d{3})/, '$1-$2');

  adicionarTelefone(): void {
    this.telefones.push(this.novoTelefone());
    setTimeout(() =>
      this.elemento.nativeElement
        .querySelector<HTMLInputElement>(`#telefone-${this.telefones.length - 1}`)
        ?.focus(),
    );
  }

  removerTelefone(indice: number): void {
    this.telefones.removeAt(indice);
    this.telefones.markAsDirty();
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
      const cliente = await this.api.invoke(cadastrarCliente, { body: this.corpo() });
      this.salvo = true;
      this.avisos.open('Cliente cadastrado.', undefined, { duration: 5000 });
      // shortcut: volta à lista filtrada pelo documento; trocar por /clientes/:id quando a ficha (T11) existir.
      await this.router.navigate(['/clientes'], { queryParams: { busca: cliente.documento } });
    } catch (erro) {
      this.tratarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  /** Para o canDeactivate: só pergunta se há algo preenchido e não salvo. */
  async podeSair(): Promise<boolean> {
    if (this.salvo || !this.form.dirty) return true;
    const resposta = await confirmar(this.dialog, {
      titulo: 'Sair sem cadastrar o cliente?',
      consequencia: 'O que você preencheu será perdido.',
      rotuloConfirmar: 'Sair sem salvar',
    });
    return resposta === 'confirmar';
  }

  private novoTelefone() {
    return this.fb.control('', [Validators.required, Validators.maxLength(25), telefoneValidator]);
  }

  private corpo(): ClienteRequest {
    const v = this.form.getRawValue();
    const texto = (valor: string) => valor.trim() || undefined;
    const e = v.endereco;
    const endereco = {
      cep: texto(e.cep.replace(/\D/g, '')),
      logradouro: texto(e.logradouro),
      numero: texto(e.numero),
      complemento: texto(e.complemento),
      bairro: texto(e.bairro),
      cidade: texto(e.cidade),
      uf: texto(e.uf),
    };
    const q = v.qualificacao;
    return {
      tipo: v.tipo,
      nome: v.nome.trim(),
      documento: semPontuacao(v.documento),
      telefones: v.telefones.map((t) => t.replace(/\D/g, '')),
      email: texto(v.email),
      ...(v.tipo === 'PF' && {
        nacionalidade: texto(q.nacionalidade),
        estadoCivil: q.estadoCivil || undefined,
        profissao: texto(q.profissao),
      }),
      endereco: Object.values(endereco).some(Boolean) ? endereco : undefined,
    };
  }

  private tratarErro(erro: unknown): void {
    const problema = lerProblema(erro);
    if (problema.codigo === 'documento-ja-cadastrado') {
      const documento = this.form.controls.documento;
      this.documentoExistente.set(semPontuacao(documento.value));
      documento.setErrors({ jaCadastrado: true });
      documento.markAsTouched();
      this.focarPrimeiroInvalido();
    } else if (
      problema.codigo === 'dados-invalidos' &&
      aplicarErrosNoFormulario(this.form, problema.campos)
    ) {
      this.focarPrimeiroInvalido();
    } else if (problema.codigo === 'limite-do-plano') {
      this.aviso.set(
        `${problema.detail ?? 'O plano do escritório chegou ao limite de clientes.'} ` +
          'Só excluir cadastros sem uso libera vaga; desativar não libera.',
      );
    } else if (problema.status === 403) {
      this.aviso.set('Você não tem permissão para cadastrar clientes.');
    } else {
      // Inclui o 400 do domínio sem `campos` (ex.: "UF inválida."), que chega só com a mensagem.
      this.aviso.set(
        problema.status === 0 || problema.status >= 500
          ? ERRO_DE_REDE
          : (problema.detail ?? ERRO_DE_REDE),
      );
    }
  }

  /** Abre o painel que tiver erro (senão o foco não chega ao campo) e foca o primeiro inválido. */
  private focarPrimeiroInvalido(): void {
    if (this.form.controls.qualificacao.invalid) this.qualificacaoAberta.set(true);
    if (this.form.controls.endereco.invalid) this.enderecoAberto.set(true);
    setTimeout(() =>
      this.elemento.nativeElement
        .querySelector<HTMLElement>('input.ng-invalid, mat-select.ng-invalid')
        ?.focus(),
    );
  }
}
