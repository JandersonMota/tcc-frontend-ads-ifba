import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { delegar } from '../../api/fn/atividades/delegar';
import { listarEquipe } from '../../api/fn/equipes/listar-equipe';
import { listarUsuario } from '../../api/fn/usuarios/listar-usuario';
import { AtividadeResponse } from '../../api/models/atividade-response';
import { DelegarAtividadeRequest } from '../../api/models/delegar-atividade-request';
import { EquipeResponse } from '../../api/models/equipe-response';
import { ERRO_DE_REDE, lerProblema } from '../../nucleo/http/problema';
import { Sessao } from '../../nucleo/sessao/sessao';

interface Pessoa {
  id: string;
  nome: string;
}
export interface Delegacao {
  atividade: AtividadeResponse;
  /** "Atividade delegada para Lucas." ou "Atividade na fila da equipe Trabalhista.", com a saída de Minhas. */
  mensagem: string;
}

/** As três escolhas da tela viram as combinações da API: só pessoa, só equipe (fila), equipe + membro. */
export function corpoDaDelegacao(
  modo: 'pessoa' | 'equipe',
  pessoa: string | null,
  equipe: string | null,
  membro: string | null,
): DelegarAtividadeRequest | null {
  if (modo === 'pessoa') return pessoa ? { responsavelId: pessoa } : null;
  if (!equipe) return null;
  return membro ? { equipeId: equipe, responsavelId: membro } : { equipeId: equipe };
}

/** Diálogo de delegar (D03, HU19 e HU28), especificado em docs/ux-ui/05-telas/atividades.md §5. */
@Component({
  selector: 'app-delegar',
  imports: [
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatRadioModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>Delegar "{{ atividade.titulo }}"</h2>
    <mat-dialog-content>
      @if (carregando()) {
        <p role="status">Carregando as pessoas e as equipes…</p>
      } @else {
        <mat-radio-group
          class="modos"
          aria-label="Delegar para"
          [ngModel]="modo()"
          (ngModelChange)="modo.set($event)"
        >
          <mat-radio-button value="pessoa">Uma pessoa</mat-radio-button>
          <mat-radio-button value="equipe" [disabled]="!equipes().length"
            >Uma equipe</mat-radio-button
          >
        </mat-radio-group>

        @if (modo() === 'pessoa') {
          <mat-form-field appearance="outline">
            <mat-label>Pessoa</mat-label>
            <mat-select [ngModel]="pessoa()" (ngModelChange)="pessoa.set($event)">
              @for (p of pessoas(); track p.id) {
                <mat-option [value]="p.id"
                  >{{ p.nome }}{{ p.id === eu ? ' (você)' : '' }}</mat-option
                >
              }
            </mat-select>
          </mat-form-field>
          @if (equipeAtual(); as e) {
            <p class="dica">
              Ao delegar para uma pessoa, a atividade sai da fila da equipe {{ e }}.
            </p>
          }
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Equipe</mat-label>
            <mat-select [ngModel]="equipe()" (ngModelChange)="equipe.set($event); membro.set(null)">
              @for (e of equipes(); track e.id) {
                <mat-option [value]="e.id" [disabled]="!ativos(e).length">
                  {{ e.nome }}{{ ativos(e).length ? '' : ' (sem membros ativos)' }}
                </mat-option>
              }
            </mat-select>
          </mat-form-field>
          @if (equipeEscolhida(); as e) {
            <mat-radio-group
              class="modos"
              aria-label="Na equipe"
              [ngModel]="membro() ? 'membro' : 'fila'"
              (ngModelChange)="membro.set($event === 'fila' ? null : ativos(e)[0].id)"
            >
              <mat-radio-button value="fila">Deixar na fila da equipe</mat-radio-button>
              <mat-radio-button value="membro">Para um membro</mat-radio-button>
            </mat-radio-group>
            @if (membro()) {
              <mat-form-field appearance="outline">
                <mat-label>Membro</mat-label>
                <mat-select [ngModel]="membro()" (ngModelChange)="membro.set($event)">
                  @for (m of ativos(e); track m.id) {
                    <mat-option [value]="m.id"
                      >{{ m.nome }}{{ m.id === eu ? ' (você)' : '' }}</mat-option
                    >
                  }
                </mat-select>
              </mat-form-field>
            }
          }
        }

        @if (consequencia(); as texto) {
          <p class="dica">{{ texto }}</p>
        }
        @if (erro(); as texto) {
          <p class="erro" role="alert">{{ texto }}</p>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close type="button">Cancelar</button>
      <button
        mat-flat-button
        type="button"
        [disabled]="!corpo() || enviando()"
        [attr.aria-busy]="enviando()"
        (click)="enviar()"
      >
        {{ enviando() ? 'Delegando…' : 'Delegar' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .modos {
      display: flex;
      flex-wrap: wrap;
      gap: 0 16px;
      margin-bottom: 8px;
    }
    .dica {
      margin: 0;
      color: var(--jd-texto-secundario);
    }
    .erro {
      margin: 0;
      color: var(--jd-erro-texto);
    }
  `,
})
export class Delegar implements OnInit {
  private readonly api = inject(Api);
  private readonly ref = inject<MatDialogRef<Delegar, Delegacao>>(MatDialogRef);
  readonly atividade = inject<AtividadeResponse>(MAT_DIALOG_DATA);
  readonly eu = inject(Sessao).perfil()?.id;

  readonly carregando = signal(true);
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly pessoas = signal<Pessoa[]>([]);
  readonly equipes = signal<EquipeResponse[]>([]);
  readonly modo = signal<'pessoa' | 'equipe'>('pessoa');
  readonly pessoa = signal<string | null>(null);
  readonly equipe = signal<string | null>(null);
  readonly membro = signal<string | null>(null);

  readonly ativos = (e: EquipeResponse) => e.membros.filter((m) => m.ativo);
  readonly equipeEscolhida = computed(() => this.equipes().find((e) => e.id === this.equipe()));
  readonly equipeAtual = computed(
    () => this.equipes().find((e) => e.id === this.atividade.equipeId)?.nome,
  );
  readonly corpo = computed(() =>
    corpoDaDelegacao(this.modo(), this.pessoa(), this.equipe(), this.membro()),
  );
  private readonly nomeDe = (id: string) =>
    id === this.eu ? 'você' : (this.pessoas().find((p) => p.id === id)?.nome ?? 'a pessoa');
  readonly consequencia = computed(() => {
    const corpo = this.corpo();
    if (!corpo) return null;
    if (corpo.responsavelId)
      return corpo.responsavelId === this.eu
        ? 'A atividade fica com você.'
        : `${this.nomeDe(corpo.responsavelId)} será notificado.`;
    return `A atividade fica na fila da equipe ${this.equipeEscolhida()?.nome} até um membro assumi-la.`;
  });

  async ngOnInit(): Promise<void> {
    const [equipes, usuarios] = await Promise.allSettled([
      this.api.invoke(listarEquipe, {}),
      this.api.invoke(listarUsuario, { size: 200 }),
    ]);
    const lista = equipes.status === 'fulfilled' ? equipes.value : [];
    this.equipes.set(lista);
    // Sem USUARIO_VISUALIZAR, oferece os membros ativos das equipes.
    const pessoas: Pessoa[] =
      usuarios.status === 'fulfilled'
        ? usuarios.value.content.filter((u) => u.ativo)
        : lista.flatMap((e) => this.ativos(e));
    this.pessoas.set(
      [...new Map(pessoas.map((p) => [p.id, { id: p.id, nome: p.nome }])).values()].sort((a, b) =>
        a.nome.localeCompare(b.nome),
      ),
    );
    this.carregando.set(false);
  }

  async enviar(): Promise<void> {
    const corpo = this.corpo();
    if (!corpo || this.enviando()) return;
    this.enviando.set(true);
    this.erro.set(null);
    try {
      const atividade = await this.api.invoke(delegar, { id: this.atividade.id, body: corpo });
      const eraMinha =
        this.atividade.responsavelId === this.eu && atividade.responsavelId !== this.eu;
      const destino = corpo.responsavelId
        ? `Atividade delegada para ${this.nomeDe(corpo.responsavelId)}.`
        : `Atividade na fila da equipe ${this.equipeEscolhida()?.nome}.`;
      this.ref.close({
        atividade,
        mensagem: eraMinha ? `${destino} Ela saiu de Minhas.` : destino,
      });
    } catch (erro) {
      const { status, detail } = lerProblema(erro);
      this.erro.set(status === 0 || status >= 500 ? ERRO_DE_REDE : (detail ?? ERRO_DE_REDE));
    } finally {
      this.enviando.set(false);
    }
  }
}

/** Abre o diálogo; resolve com a atividade delegada e a mensagem, ou undefined se cancelou. */
export function abrirDelegar(
  dialog: MatDialog,
  atividade: AtividadeResponse,
): Promise<Delegacao | undefined> {
  return firstValueFrom(
    dialog
      .open<Delegar, AtividadeResponse, Delegacao>(Delegar, {
        data: atividade,
        width: '480px',
        maxWidth: '95vw',
      })
      .afterClosed(),
  );
}

/** Delegar só faz sentido em atividade pendente (a API recusa concluída e cancelada). */
export const podeDelegar = (a: AtividadeResponse) =>
  a.status !== 'CONCLUIDA' && a.status !== 'CANCELADA';
