import { Component, Directive, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { agendar } from '../../api/fn/audiencias-do-processo/agendar';
import { alterarAudiencia } from '../../api/fn/audiencias-do-processo/alterar-audiencia';
import { alterarPrazo } from '../../api/fn/prazos-do-processo/alterar-prazo';
import { registrarPrazo } from '../../api/fn/prazos-do-processo/registrar-prazo';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { AudienciaRequest } from '../../api/models/audiencia-request';
import { AudienciaResponse } from '../../api/models/audiencia-response';
import { PrazoRequest } from '../../api/models/prazo-request';
import { PrazoResponse } from '../../api/models/prazo-response';
import { aplicarErrosNoFormulario } from '../../compartilhado/erros-de-formulario';
import { TIPO_AUDIENCIA } from '../../compartilhado/rotulos';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

// Diálogos de prazo (D06) e audiência (D07) da ficha do processo, especificados em
// docs/ux-ui/05-telas/processos.md, aba Prazos e audiências. Limites iguais aos dos requests.

interface Pessoa {
  id: string;
  nome: string;
}
interface Dados<T> {
  processoId: string;
  /** Ao editar. */
  item?: T;
  /** Quem a ficha já conhece (advogados e você), para quando não há acesso aos usuários. */
  pessoas: Pessoa[];
}

/** "2026-12-10T14:30" (datetime-local, hora local) a partir do ISO com fuso, e o inverso. */
export function paraDataHoraLocal(iso: string): string {
  const d = new Date(iso);
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
export const paraIso = (local: string) => new Date(local).toISOString();

/** A data de início (intimação) não pode passar da data final. */
function inicioAteOFim(grupo: AbstractControl): ValidationErrors | null {
  const { dataInicio, dataFim } = grupo.value as { dataInicio: string; dataFim: string };
  return dataInicio && dataFim && dataInicio > dataFim ? { inicioDepoisDoFim: true } : null;
}

/** Base comum: responsável (padrão, quem agenda), "Fulano será notificado." e o envio. */
@Directive()
abstract class DialogoDeCompromisso<
  T extends { id: string; responsavelId: string },
> implements OnInit {
  protected readonly api = inject(Api);
  protected readonly ref = inject<MatDialogRef<unknown, T>>(MatDialogRef);
  protected readonly fb = inject(NonNullableFormBuilder);
  readonly dados = inject<Dados<T>>(MAT_DIALOG_DATA);
  readonly eu = inject(Sessao).perfil()?.id ?? '';

  readonly pessoas = signal<Pessoa[]>(this.dados.pessoas);
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly responsavel = this.fb.control(this.dados.item?.responsavelId ?? this.eu);
  private readonly escolhido = toSignal(this.responsavel.valueChanges, {
    initialValue: this.responsavel.value,
  });
  /** Quem recebe a notificação: o responsável, quando não é você. */
  readonly notificado = computed(() => {
    const id = this.escolhido();
    return id && id !== this.eu ? (this.pessoas().find((p) => p.id === id)?.nome ?? null) : null;
  });

  async ngOnInit(): Promise<void> {
    try {
      const pagina = await this.api.invoke(listarUsuario, { size: 200 });
      const ativos = pagina.content.filter((u) => u.ativo || u.id === this.responsavel.value);
      this.pessoas.set(ativos.map((u) => ({ id: u.id, nome: u.nome })));
    } catch {
      // Sem USUARIO_VISUALIZAR: ficam os advogados do processo e você.
    }
  }

  protected async salvar(form: FormGroup, enviar: () => Promise<T>): Promise<void> {
    if (this.enviando()) return;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    try {
      this.ref.close(await enviar());
    } catch (erro) {
      const problema = lerProblema(erro);
      if (problema.codigo !== 'dados-invalidos' || !aplicarErrosNoFormulario(form, problema.campos))
        this.erro.set(
          problema.status === 0 || problema.status >= 500
            ? ERRO_DE_REDE
            : (problema.detail ?? ERRO_DE_REDE),
        );
    } finally {
      this.enviando.set(false);
    }
  }

  erroDo(form: FormGroup, campo: string, obrigatorio: string): string {
    const erros = form.get(campo)?.errors ?? {};
    if (erros['servidor']) return erros['servidor'];
    if (erros['required']) return obrigatorio;
    if (erros['maxlength']) return `Use até ${erros['maxlength'].requiredLength} caracteres.`;
    return '';
  }
}

const ESTILOS = `
  mat-dialog-content { display: flex; flex-direction: column; gap: 4px; }
  .linha { display: flex; flex-wrap: wrap; gap: 0 16px; }
  .linha > * { flex: 1 1 180px; }
  fieldset { margin: 0 0 16px; padding: 0; border: 0; }
  legend { margin-bottom: 4px; font-size: 0.875rem; color: var(--jd-texto-secundario); }
  .erro { margin: 0; color: var(--jd-erro-texto); }
`;
const IMPORTS = [
  ReactiveFormsModule,
  MatButtonModule,
  MatButtonToggleModule,
  MatDialogModule,
  MatFormFieldModule,
  MatInputModule,
  MatSelectModule,
];

@Component({
  selector: 'app-dialogo-prazo',
  imports: IMPORTS,
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <h2 mat-dialog-title>{{ dados.item ? 'Editar prazo' : 'Novo prazo' }}</h2>
      <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Descrição</mat-label>
          <input matInput formControlName="descricao" placeholder="Contestação" />
          <mat-error>{{ erroDo(form, 'descricao', 'Informe a descrição.') }}</mat-error>
        </mat-form-field>
        <div class="linha">
          <mat-form-field appearance="outline">
            <mat-label>Data final</mat-label>
            <input matInput type="date" formControlName="dataFim" />
            <mat-hint>Último dia do prazo.</mat-hint>
            <mat-error>{{ erroDo(form, 'dataFim', 'Informe a data final.') }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Início (opcional)</mat-label>
            <input matInput type="date" formControlName="dataInicio" />
            <mat-hint>Intimação ou publicação.</mat-hint>
          </mat-form-field>
        </div>
        @if (form.hasError('inicioDepoisDoFim') && form.controls.dataInicio.touched) {
          <p class="erro" role="alert">O início não pode ser depois da data final.</p>
        }
        <fieldset>
          <legend>Prioridade</legend>
          <mat-button-toggle-group formControlName="prioridade" hideSingleSelectionIndicator>
            <mat-button-toggle value="BAIXA">Baixa</mat-button-toggle>
            <mat-button-toggle value="MEDIA">Média</mat-button-toggle>
            <mat-button-toggle value="ALTA">Alta</mat-button-toggle>
          </mat-button-toggle-group>
        </fieldset>
        <mat-form-field appearance="outline">
          <mat-label>Responsável</mat-label>
          <mat-select [formControl]="responsavel">
            @for (p of pessoas(); track p.id) {
              <mat-option [value]="p.id">{{ p.nome }}{{ p.id === eu ? ' (você)' : '' }}</mat-option>
            }
          </mat-select>
          <mat-hint>{{ notificado() ? notificado() + ' será notificado.' : '' }}</mat-hint>
        </mat-form-field>
        @if (erro(); as texto) {
          <p class="erro" role="alert">{{ texto }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close type="button">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="enviando()" [attr.aria-busy]="enviando()">
          {{ enviando() ? 'Salvando…' : dados.item ? 'Salvar' : 'Registrar prazo' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: ESTILOS,
})
export class DialogoPrazo extends DialogoDeCompromisso<PrazoResponse> {
  readonly form = this.fb.group(
    {
      descricao: [
        this.dados.item?.descricao ?? '',
        [Validators.required, Validators.maxLength(500)],
      ],
      dataFim: [this.dados.item?.dataFim.slice(0, 10) ?? '', Validators.required],
      dataInicio: [this.dados.item?.dataInicio?.slice(0, 10) ?? ''],
      prioridade: this.fb.control<'BAIXA' | 'MEDIA' | 'ALTA'>(
        this.dados.item?.prioridade ?? 'MEDIA',
      ),
    },
    { validators: inicioAteOFim },
  );

  enviar(): Promise<void> {
    return this.salvar(this.form, () => {
      const v = this.form.getRawValue();
      const body: PrazoRequest = {
        descricao: v.descricao.trim(),
        dataFim: v.dataFim,
        dataInicio: v.dataInicio || undefined,
        prioridade: v.prioridade,
        responsavelId: this.responsavel.value || undefined,
      };
      const { processoId: id, item } = this.dados;
      return item
        ? this.api.invoke(alterarPrazo, { id, prazoId: item.id, body })
        : this.api.invoke(registrarPrazo, { id, body });
    });
  }
}

@Component({
  selector: 'app-dialogo-audiencia',
  imports: IMPORTS,
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <h2 mat-dialog-title>{{ dados.item ? 'Editar audiência' : 'Nova audiência' }}</h2>
      <mat-dialog-content>
        <div class="linha">
          <mat-form-field appearance="outline">
            <mat-label>Tipo</mat-label>
            <mat-select formControlName="tipo">
              @for (t of tipos; track t[0]) {
                <mat-option [value]="t[0]">{{ t[1] }}</mat-option>
              }
            </mat-select>
            <mat-error>Escolha o tipo.</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Data e hora</mat-label>
            <input matInput type="datetime-local" formControlName="dataHora" />
            <mat-error>{{ erroDo(form, 'dataHora', 'Informe a data e a hora.') }}</mat-error>
          </mat-form-field>
        </div>
        <mat-form-field appearance="outline">
          <mat-label>Local ou link (opcional)</mat-label>
          <input matInput formControlName="local" placeholder="Sala 3 da 2ª Vara ou https://…" />
          <mat-hint>Um link vira o botão "Entrar na sala virtual".</mat-hint>
          <mat-error>{{ erroDo(form, 'local', '') }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Observações (opcional)</mat-label>
          <textarea matInput formControlName="observacoes" rows="3"></textarea>
          <mat-error>{{ erroDo(form, 'observacoes', '') }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Responsável</mat-label>
          <mat-select [formControl]="responsavel">
            @for (p of pessoas(); track p.id) {
              <mat-option [value]="p.id">{{ p.nome }}{{ p.id === eu ? ' (você)' : '' }}</mat-option>
            }
          </mat-select>
          <mat-hint>{{ notificado() ? notificado() + ' será notificado.' : '' }}</mat-hint>
        </mat-form-field>
        @if (erro(); as texto) {
          <p class="erro" role="alert">{{ texto }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close type="button">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="enviando()" [attr.aria-busy]="enviando()">
          {{ enviando() ? 'Salvando…' : dados.item ? 'Salvar' : 'Agendar audiência' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: ESTILOS,
})
export class DialogoAudiencia extends DialogoDeCompromisso<AudienciaResponse> {
  readonly tipos = Object.entries(TIPO_AUDIENCIA);
  readonly form = this.fb.group({
    tipo: this.fb.control<AudienciaRequest['tipo'] | ''>(
      this.dados.item?.tipo ?? '',
      Validators.required,
    ),
    dataHora: [
      this.dados.item ? paraDataHoraLocal(this.dados.item.dataHora) : '',
      Validators.required,
    ],
    local: [this.dados.item?.local ?? '', Validators.maxLength(300)],
    observacoes: [this.dados.item?.observacoes ?? '', Validators.maxLength(2000)],
  });

  enviar(): Promise<void> {
    return this.salvar(this.form, () => {
      const v = this.form.getRawValue();
      const body: AudienciaRequest = {
        tipo: v.tipo as AudienciaRequest['tipo'],
        dataHora: paraIso(v.dataHora),
        local: v.local.trim() || undefined,
        observacoes: v.observacoes.trim() || undefined,
        responsavelId: this.responsavel.value || undefined,
      };
      const { processoId: id, item } = this.dados;
      return item
        ? this.api.invoke(alterarAudiencia, { id, audienciaId: item.id, body })
        : this.api.invoke(agendar, { id, body });
    });
  }
}

const OPCOES = { width: '560px', maxWidth: '95vw', autoFocus: 'first-tabbable' } as const;

/** Abre o diálogo de prazo; resolve com o prazo salvo ou undefined se cancelou. */
export const abrirPrazo = (dialog: MatDialog, dados: Dados<PrazoResponse>) =>
  firstValueFrom(
    dialog
      .open<DialogoPrazo, Dados<PrazoResponse>, PrazoResponse>(DialogoPrazo, {
        ...OPCOES,
        data: dados,
      })
      .afterClosed(),
  );

/** Abre o diálogo de audiência; resolve com a audiência salva ou undefined se cancelou. */
export const abrirAudiencia = (dialog: MatDialog, dados: Dados<AudienciaResponse>) =>
  firstValueFrom(
    dialog
      .open<DialogoAudiencia, Dados<AudienciaResponse>, AudienciaResponse>(DialogoAudiencia, {
        ...OPCOES,
        data: dados,
      })
      .afterClosed(),
  );
