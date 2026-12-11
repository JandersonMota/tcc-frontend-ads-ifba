import { Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Abas locais do financeiro (financeiro.md §2). */
@Component({
  selector: 'app-abas-do-financeiro',
  imports: [MatTabsModule, RouterLink, RouterLinkActive],
  template: `
    <nav mat-tab-nav-bar [tabPanel]="painel" aria-label="Financeiro" mat-stretch-tabs="false">
      @for (aba of abas; track aba.link) {
        <a
          mat-tab-link
          [routerLink]="aba.link"
          routerLinkActive
          #ativa="routerLinkActive"
          [active]="ativa.isActive"
          >{{ aba.rotulo }}</a
        >
      }
    </nav>
    <mat-tab-nav-panel #painel><ng-content /></mat-tab-nav-panel>
  `,
})
export class AbasDoFinanceiro {
  readonly abas = [
    { link: '/financeiro/a-receber', rotulo: 'A receber' },
    { link: '/financeiro/a-pagar', rotulo: 'A pagar' },
    { link: '/financeiro/honorarios', rotulo: 'Honorários' },
    { link: '/financeiro/contratos', rotulo: 'Contratos' },
    { link: '/financeiro/caixa', rotulo: 'Caixa' },
    { link: '/financeiro/relatorios', rotulo: 'Relatórios' },
  ];
}
