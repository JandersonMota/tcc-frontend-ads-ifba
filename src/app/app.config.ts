import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import {
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { autenticacaoInterceptor } from './nucleo/http/autenticacao.interceptor';
import { TituloDaPagina } from './nucleo/layout/titulo';
import { Sessao } from './nucleo/sessao/sessao';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Parâmetros da URL (?voltar=) chegam aos componentes como input().
    provideRouter(routes, withComponentInputBinding()),
    // Nas fichas, o título da aba leva o nome do registro.
    { provide: TitleStrategy, useExisting: TituloDaPagina },
    provideHttpClient(withFetch(), withInterceptors([autenticacaoInterceptor])),
    // Ícones do Material Symbols, já carregado no index.html.
    provideAppInitializer(() => {
      inject(MatIconRegistry).setDefaultFontSetClass('material-symbols-outlined');
      inject(Sessao); // retoma a renovação da sessão guardada na aba (ao recarregar a página)
    }),
    // Datas, números e moeda no padrão brasileiro (dd/MM/aaaa, vírgula decimal, R$).
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
  ],
};
