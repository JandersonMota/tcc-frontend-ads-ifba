import { Injectable, inject, signal } from '@angular/core';
import { MatSnackBar, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Api } from '../../api/api';
import { renovar } from '../../api/fn/autenticacao/renovar';
import { sair } from '../../api/fn/autenticacao/sair';
import { consultarPerfil } from '../../api/fn/perfil/consultar-perfil';
import { LoginResponse } from '../../api/models/login-response';
import { PerfilResponse } from '../../api/models/perfil-response';
import { lerProblema } from '../http/problema';

interface DadosSessao {
  token: string;
  /** Instante (ms desde a época) em que o token deixa de valer. */
  expiraEm: number;
}

const CHAVE = 'juridora.sessao';
/** Antecedência da renovação (e do aviso) em relação ao fim do token. */
export const ANTECEDENCIA_MS = 2 * 60_000;

/**
 * Sessão com renovação deslizante (backend, ADR-018), conforme docs/ux-ui/04 §7:
 * - perto do fim do token, renova sozinha se a pessoa usou a tela desde a última renovação;
 * - sem uso, avisa e oferece [Continuar conectado] (WCAG 2.2.1);
 * - no fim, ou num 401, leva para /entrar guardando a rota para voltar.
 * O token fica em memória e no sessionStorage (some ao fechar a aba), nunca no localStorage.
 */
/** Chaves dos rascunhos no sessionStorage (compartilhado/rascunho.ts); Sair apaga todos. */
export const PREFIXO_RASCUNHO = 'rascunho:';

@Injectable({ providedIn: 'root' })
export class Sessao {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly avisos = inject(MatSnackBar);

  private readonly dados = signal<DadosSessao | null>(lerGuardada());
  /** Quem está logado (nome, permissões); carregado pela casca da área autenticada. */
  readonly perfil = signal<PerfilResponse | null>(null);
  /** Houve clique ou tecla desde a última renovação. Requisições não contam: atualizações automáticas não podem manter a sessão viva. */
  private ativa = false;
  /** Falso depois que a API recusou renovar por ter atingido a duração máxima (12 h). */
  private renovavel = true;
  private renovacao?: Promise<boolean>;
  private temporizadores: ReturnType<typeof setTimeout>[] = [];
  private aviso?: MatSnackBarRef<TextOnlySnackBar>;

  constructor() {
    const marcarUso = () => (this.ativa = true);
    document.addEventListener('pointerdown', marcarUso, { capture: true, passive: true });
    document.addEventListener('keydown', marcarUso, { capture: true, passive: true });
    this.agendar();
  }

  token(): string | null {
    const dados = this.dados();
    return dados && dados.expiraEm > Date.now() ? dados.token : null;
  }

  autenticado(): boolean {
    return this.token() !== null;
  }

  /** Quem está logado, pelo `sub` do token: separa os rascunhos de cada pessoa na mesma aba. */
  usuarioId(): string | null {
    try {
      const corpo = this.dados()?.token.split('.')[1] ?? '';
      return JSON.parse(atob(corpo.replace(/-/g, '+').replace(/_/g, '/'))).sub ?? null;
    } catch {
      return null;
    }
  }

  iniciar(resposta: LoginResponse): void {
    this.renovavel = true;
    this.guardar(resposta);
  }

  async carregarPerfil(): Promise<PerfilResponse> {
    const perfil = this.perfil() ?? (await this.api.invoke(consultarPerfil));
    this.perfil.set(perfil);
    return perfil;
  }

  pode(permissao: string): boolean {
    return this.perfil()?.permissoes.includes(permissao) ?? false;
  }

  /** "Sair": revoga o token na API (se ela responder) e encerra a sessão local. */
  async sair(): Promise<void> {
    await this.api.invoke(sair).catch(() => undefined);
    // Sair de propósito descarta os rascunhos; a sessão que expira os mantém (04 §7).
    Object.keys(sessionStorage)
      .filter((chave) => chave.startsWith(PREFIXO_RASCUNHO))
      .forEach((chave) => sessionStorage.removeItem(chave));
    this.encerrar();
    await this.router.navigate(['/entrar'], { queryParams: { motivo: 'saiu' } });
  }

  encerrar(): void {
    sessionStorage.removeItem(CHAVE);
    this.dados.set(null);
    this.perfil.set(null);
    this.limparTemporizadores();
    this.aviso?.dismiss();
  }

  /** Troca o token por um novo. Uma renovação por vez: o token antigo é de uso único. */
  renovar(): Promise<boolean> {
    this.renovacao ??= this.api
      .invoke(renovar)
      .then((resposta) => {
        this.guardar(resposta);
        return true;
      })
      .catch((erro) => {
        const problema = lerProblema(erro);
        if (problema.codigo === 'sessao-expirada') this.renovavel = false;
        else if (problema.status === 401) this.expirar(); // token revogado (ex.: aba duplicada renovou antes)
        return false;
      })
      .finally(() => (this.renovacao = undefined));
    return this.renovacao;
  }

  /** Encerra a sessão e leva para o login, que volta para a tela atual depois de entrar. */
  expirar(): void {
    if (!this.dados()) return;
    const voltar = this.router.url;
    this.encerrar();
    void this.router.navigate(['/entrar'], {
      queryParams: {
        voltar: voltar.startsWith('/entrar') ? null : voltar,
        motivo: 'sessao-expirada',
      },
    });
  }

  private guardar(resposta: LoginResponse): void {
    const dados = { token: resposta.token, expiraEm: Date.now() + resposta.expiraEm * 1000 };
    sessionStorage.setItem(CHAVE, JSON.stringify(dados));
    this.dados.set(dados);
    this.ativa = false;
    this.aviso?.dismiss();
    this.agendar();
  }

  private agendar(): void {
    this.limparTemporizadores();
    const dados = this.dados();
    if (!dados) return;
    const resta = dados.expiraEm - Date.now();
    this.temporizadores = [
      setTimeout(() => this.antesDoFim(), Math.max(0, resta - ANTECEDENCIA_MS)),
      setTimeout(() => this.expirar(), Math.max(0, resta)),
    ];
  }

  private async antesDoFim(): Promise<void> {
    if (this.renovavel && this.ativa && (await this.renovar())) return;
    if (this.dados()) this.avisar();
  }

  private avisar(): void {
    const resta = Math.max(0, (this.dados()?.expiraEm ?? 0) - Date.now());
    const minutos = Math.max(1, Math.round(resta / 60_000));
    const tempo = `${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`;
    if (this.renovavel) {
      this.aviso = this.avisos.open(
        `Sua sessão termina em ${tempo} por falta de uso.`,
        'Continuar conectado',
        { duration: resta, politeness: 'assertive' },
      );
      this.aviso.onAction().subscribe(() => void this.renovar());
    } else {
      this.aviso = this.avisos.open(
        `Sua sessão chegou ao limite de 12 horas e termina em ${tempo}. Salve o que está fazendo.`,
        'Entendi',
        { duration: resta, politeness: 'assertive' },
      );
    }
  }

  private limparTemporizadores(): void {
    this.temporizadores.forEach(clearTimeout);
    this.temporizadores = [];
  }
}

function lerGuardada(): DadosSessao | null {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? 'null');
  } catch {
    return null;
  }
}
