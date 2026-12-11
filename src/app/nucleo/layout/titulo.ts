import { Injectable, Signal, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

const caminho = (url: string) => url.split(/[?#]/)[0];

/**
 * Título da aba (docs/ux-ui/10 §4): o `title` da rota, e nas fichas o nome do registro com a
 * seção, "Ana Souza · Clientes · Juridora". O nome fica preso ao caminho, então trocar de aba
 * na ficha (?aba=) não o apaga e sair da ficha volta ao título da rota.
 */
@Injectable({ providedIn: 'root' })
export class TituloDaPagina extends TitleStrategy {
  private readonly title = inject(Title);
  // Sem inject(Router): o Router depende do TitleStrategy (dependência circular).
  private atual = '';
  private nomeado?: { caminho: string; titulo: string };

  override updateTitle(estado: RouterStateSnapshot): void {
    this.atual = caminho(estado.url);
    const daRota = this.buildTitle(estado) ?? 'Juridora';
    const nomeado = this.nomeado?.caminho === this.atual ? this.nomeado : undefined;
    this.title.setTitle(nomeado?.titulo ?? daRota);
  }

  nomear(nome: string, secao: string): void {
    this.nomeado = { caminho: this.atual, titulo: `${nome} · ${secao} · Juridora` };
    this.title.setTitle(this.nomeado.titulo);
  }
}

/** Na ficha, num inicializador de campo: `tituloComNome(this.cliente, (c) => c.nome, 'Clientes')`. */
export function tituloComNome<T>(
  registro: Signal<T | null>,
  nome: (r: T) => string,
  secao: string | (() => string),
) {
  const titulo = inject(TituloDaPagina);
  return effect(() => {
    const r = registro();
    if (r) titulo.nomear(nome(r), typeof secao === 'string' ? secao : secao());
  });
}
