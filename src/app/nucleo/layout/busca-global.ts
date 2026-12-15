import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { debounceTime } from 'rxjs';
import { Api } from '../../api/api';
import { listarCliente } from '../../api/fn/clientes/listar-cliente';
import { listarProcesso } from '../../api/fn/processos/listar-processo';
import { ClienteResponse } from '../../api/models/cliente-response';
import { ProcessoResponse } from '../../api/models/processo-response';
import { DocumentoPipe } from '../../compartilhado/formatos';
import { Sessao } from '../sessao/sessao';
import { Preferencias } from './preferencias';

const MINIMO = 2;
const POR_GRUPO = 5;

/** Atalho de uma tecla só fora de campos de texto, para não roubar a tecla de quem digita. */
export function ehAtalho(evento: KeyboardEvent, tecla = '/'): boolean {
  const alvo = evento.target as HTMLElement | null;
  const digitando =
    !!alvo && (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName));
  return evento.key === tecla && !evento.ctrlKey && !evento.metaKey && !evento.altKey && !digitando;
}

/**
 * Busca global do cabeçalho ("Cadê o processo do João?", docs/ux-ui/02 §4): clientes e processos
 * em paralelo, agrupados por tipo. O cliente abre na aba Processos da ficha. Atalho: "/".
 */
@Component({
  selector: 'app-busca-global',
  imports: [ReactiveFormsModule, MatAutocompleteModule, MatIconModule, DocumentoPipe],
  host: { '(document:keydown)': 'atalho($event)' },
  template: `
    <div class="caixa" role="search">
      <mat-icon aria-hidden="true">search</mat-icon>
      <input
        #campo
        type="search"
        [formControl]="termo"
        [matAutocomplete]="resultados"
        placeholder="Buscar cliente ou processo"
        aria-label="Buscar cliente ou processo"
        [attr.aria-keyshortcuts]="preferencias.atalhos() ? '/' : null"
      />
      @if (preferencias.atalhos()) {
        <kbd class="tecla" aria-hidden="true">/</kbd>
      }
    </div>
    <mat-autocomplete
      #resultados="matAutocomplete"
      (optionSelected)="abrir($event)"
      class="busca-global"
    >
      @if (estado() === 'buscando') {
        <mat-option disabled>Buscando…</mat-option>
      } @else if (estado() === 'erro') {
        <mat-option disabled>Não foi possível buscar agora.</mat-option>
      } @else if (estado() === 'pronto') {
        @if (!clientes().length && !processos().length) {
          <mat-option disabled>Nada encontrado para "{{ termo.value.trim() }}".</mat-option>
        }
        @if (clientes().length) {
          <mat-optgroup label="Clientes">
            @for (c of clientes(); track c.id) {
              <mat-option [value]="['/clientes', c.id]">
                {{ c.nome }}
                <small>{{ c.documento | documento }}{{ c.ativo ? '' : ' · desativado' }}</small>
              </mat-option>
            }
          </mat-optgroup>
        }
        @if (processos().length) {
          <mat-optgroup label="Processos">
            @for (p of processos(); track p.id) {
              <mat-option [value]="['/processos', p.id]">
                {{ p.numeroCnj }}
                <small>{{ resumo(p) }}</small>
              </mat-option>
            }
          </mat-optgroup>
        }
      }
    </mat-autocomplete>
  `,
  styles: `
    :host {
      flex: 0 1 320px;
      min-width: 0;
    }
    .caixa {
      display: flex;
      align-items: center;
      gap: 4px;
      width: 100%;
      height: 36px;
      padding: 0 8px;
      border: 1px solid var(--jd-borda);
      border-radius: 18px;
      background: var(--jd-superficie);
    }
    .caixa:focus-within {
      outline: 2px solid var(--jd-foco);
      outline-offset: 1px;
    }
    .caixa:focus-within .tecla {
      display: none;
    }
    mat-icon {
      color: var(--jd-texto-secundario);
    }
    input {
      flex: 1;
      min-width: 0;
      border: 0;
      outline: 0;
      font: inherit;
      color: inherit;
      background: transparent;
    }
    small {
      display: block;
      color: var(--jd-texto-secundario);
      line-height: 1.2;
    }
  `,
})
export class BuscaGlobal {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly sessao = inject(Sessao);
  readonly preferencias = inject(Preferencias);
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');

  readonly termo = new FormControl('', { nonNullable: true });
  readonly estado = signal<'parado' | 'buscando' | 'pronto' | 'erro'>('parado');
  readonly clientes = signal<ClienteResponse[]>([]);
  readonly processos = signal<ProcessoResponse[]>([]);
  private pedido = 0;

  constructor() {
    this.termo.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((termo) => void this.buscar(termo.trim()));
  }

  atalho(evento: KeyboardEvent): void {
    if (!this.preferencias.atalhos() || !ehAtalho(evento)) return;
    evento.preventDefault();
    this.campo().nativeElement.focus();
  }

  async buscar(busca: string): Promise<void> {
    const pedido = ++this.pedido;
    if (busca.length < MINIMO) return this.estado.set('parado');
    this.estado.set('buscando');
    try {
      const [clientes, processos] = await Promise.all([
        this.sessao.pode('CLIENTE_VISUALIZAR')
          ? this.api.invoke(listarCliente, { busca, situacao: 'TODOS', size: POR_GRUPO })
          : null,
        this.sessao.pode('PROCESSO_VISUALIZAR')
          ? this.api.invoke(listarProcesso, { busca, size: POR_GRUPO })
          : null,
      ]);
      if (pedido !== this.pedido) return;
      this.clientes.set(clientes?.content ?? []);
      this.processos.set(processos?.content ?? []);
      this.estado.set('pronto');
    } catch {
      if (pedido === this.pedido) this.estado.set('erro');
    }
  }

  /** "Ana Souza · Reclamação trabalhista". */
  resumo(p: ProcessoResponse): string {
    return [p.clientes.map((c) => c.nome).join(', '), p.classe].filter(Boolean).join(' · ');
  }

  abrir(evento: MatAutocompleteSelectedEvent): void {
    const destino = evento.option.value as string[];
    this.termo.setValue('', { emitEvent: false });
    this.estado.set('parado');
    this.campo().nativeElement.blur();
    void this.router.navigate(destino, {
      queryParams: destino[0] === '/clientes' ? { aba: 'processos' } : {},
    });
  }
}
