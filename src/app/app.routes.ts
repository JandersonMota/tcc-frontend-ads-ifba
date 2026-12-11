import { Routes } from '@angular/router';
import type { NovoContrato } from './financeiro/contratos/novo-contrato';
import type { NovoHonorario } from './financeiro/honorarios/novo-honorario';
import type { NovaConta } from './financeiro/nova-conta/nova-conta';
import type { NovaAtividade } from './atividades/nova-atividade/nova-atividade';
import type { NovoCliente } from './clientes/novo-cliente/novo-cliente';
import type { Grupos } from './configuracoes/grupos/grupos';
import type { NovoUsuario } from './configuracoes/usuarios/novo-usuario';
import type { NovoProcesso } from './processos/novo-processo/novo-processo';
import { autenticadoGuard } from './nucleo/sessao/autenticado.guard';
import { permissaoGuard } from './nucleo/sessao/permissao.guard';

export const routes: Routes = [
  {
    path: 'entrar',
    title: 'Entrar · Juridora',
    loadComponent: () => import('./autenticacao/entrar/entrar').then((m) => m.Entrar),
  },
  {
    path: 'criar-conta',
    title: 'Criar conta · Juridora',
    loadComponent: () => import('./autenticacao/criar-conta/criar-conta').then((m) => m.CriarConta),
  },
  {
    path: '',
    canActivate: [autenticadoGuard],
    canActivateChild: [permissaoGuard],
    loadComponent: () => import('./nucleo/layout/casca').then((m) => m.Casca),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'painel' },
      {
        path: 'sem-acesso',
        title: 'Sem acesso · Juridora',
        loadComponent: () => import('./nucleo/layout/sem-acesso').then((m) => m.SemAcesso),
      },
      { path: 'financeiro', redirectTo: 'financeiro/a-receber', pathMatch: 'full' },
      {
        path: 'financeiro/relatorios',
        title: 'Relatórios · Juridora',
        loadComponent: () => import('./financeiro/relatorios/relatorios').then((m) => m.Relatorios),
      },
      {
        path: 'financeiro/caixa',
        title: 'Caixa · Juridora',
        loadComponent: () => import('./financeiro/caixa/caixa').then((m) => m.Caixa),
      },
      {
        path: 'financeiro/contratos',
        title: 'Contratos · Juridora',
        loadComponent: () => import('./financeiro/contratos/contratos').then((m) => m.Contratos),
      },
      {
        path: 'financeiro/contratos/novo',
        title: 'Novo contrato · Juridora',
        loadComponent: () =>
          import('./financeiro/contratos/novo-contrato').then((m) => m.NovoContrato),
        canDeactivate: [(tela: NovoContrato) => tela.podeSair()],
      },
      {
        path: 'financeiro/contratos/:id',
        title: 'Contrato · Juridora',
        loadComponent: () =>
          import('./financeiro/contratos/ficha-do-contrato').then((m) => m.FichaDoContrato),
      },
      {
        path: 'financeiro/contratos/:id/editar',
        title: 'Editar contrato · Juridora',
        loadComponent: () =>
          import('./financeiro/contratos/novo-contrato').then((m) => m.NovoContrato),
        canDeactivate: [(tela: NovoContrato) => tela.podeSair()],
      },
      {
        path: 'financeiro/honorarios',
        title: 'Honorários · Juridora',
        loadComponent: () => import('./financeiro/honorarios/honorarios').then((m) => m.Honorarios),
      },
      {
        path: 'financeiro/honorarios/novo',
        title: 'Novo honorário · Juridora',
        loadComponent: () =>
          import('./financeiro/honorarios/novo-honorario').then((m) => m.NovoHonorario),
        canDeactivate: [(tela: NovoHonorario) => tela.podeSair()],
      },
      {
        path: 'financeiro/honorarios/:id',
        title: 'Honorário · Juridora',
        loadComponent: () =>
          import('./financeiro/honorarios/ficha-do-honorario').then((m) => m.FichaDoHonorario),
      },
      {
        path: 'financeiro/honorarios/:id/editar',
        title: 'Editar honorário · Juridora',
        loadComponent: () =>
          import('./financeiro/honorarios/novo-honorario').then((m) => m.NovoHonorario),
        canDeactivate: [(tela: NovoHonorario) => tela.podeSair()],
      },
      ...(['receber', 'pagar'] as const).flatMap((tipo) => [
        {
          path: `financeiro/a-${tipo}/nova`,
          title: `Nova conta a ${tipo} · Juridora`,
          data: { tipo },
          loadComponent: () =>
            import('./financeiro/nova-conta/nova-conta').then((m) => m.NovaConta),
          canDeactivate: [(tela: NovaConta) => tela.podeSair()],
        },
        {
          path: `financeiro/a-${tipo}/:id`,
          title: 'Conta · Juridora',
          data: { tipo },
          loadComponent: () =>
            import('./financeiro/detalhe-da-conta/detalhe-da-conta').then((m) => m.DetalheDaConta),
        },
        {
          path: `financeiro/a-${tipo}/:id/editar`,
          title: `Editar conta a ${tipo} · Juridora`,
          data: { tipo },
          loadComponent: () =>
            import('./financeiro/nova-conta/nova-conta').then((m) => m.NovaConta),
          canDeactivate: [(tela: NovaConta) => tela.podeSair()],
        },
      ]),
      {
        path: 'financeiro/a-receber',
        title: 'Contas a receber · Juridora',
        data: { tipo: 'receber' },
        loadComponent: () => import('./financeiro/contas/contas').then((m) => m.Contas),
      },
      {
        path: 'financeiro/a-pagar',
        title: 'Contas a pagar · Juridora',
        data: { tipo: 'pagar' },
        loadComponent: () => import('./financeiro/contas/contas').then((m) => m.Contas),
      },
      {
        path: 'notificacoes',
        title: 'Notificações · Juridora',
        loadComponent: () => import('./notificacoes/notificacoes').then((m) => m.Notificacoes),
      },
      {
        path: 'configuracoes/escritorio',
        title: 'Escritório · Juridora',
        loadComponent: () =>
          import('./configuracoes/escritorio/escritorio').then((m) => m.Escritorio),
      },
      {
        path: 'configuracoes/usuarios',
        title: 'Usuários · Juridora',
        loadComponent: () => import('./configuracoes/usuarios/usuarios').then((m) => m.Usuarios),
      },
      {
        path: 'configuracoes/usuarios/novo',
        title: 'Novo usuário · Juridora',
        loadComponent: () =>
          import('./configuracoes/usuarios/novo-usuario').then((m) => m.NovoUsuario),
        canDeactivate: [(tela: NovoUsuario) => tela.podeSair()],
      },
      {
        path: 'configuracoes/usuarios/:id',
        title: 'Usuário · Juridora',
        loadComponent: () =>
          import('./configuracoes/usuarios/ficha-do-usuario').then((m) => m.FichaDoUsuario),
      },
      {
        path: 'configuracoes/usuarios/:id/editar',
        title: 'Editar usuário · Juridora',
        loadComponent: () =>
          import('./configuracoes/usuarios/novo-usuario').then((m) => m.NovoUsuario),
        canDeactivate: [(tela: NovoUsuario) => tela.podeSair()],
      },
      {
        path: 'configuracoes/grupos',
        title: 'Grupos e permissões · Juridora',
        loadComponent: () => import('./configuracoes/grupos/grupos').then((m) => m.Grupos),
        canDeactivate: [(tela: Grupos) => tela.podeSair()],
      },
      {
        path: 'configuracoes/equipes',
        title: 'Equipes · Juridora',
        loadComponent: () => import('./configuracoes/equipes/equipes').then((m) => m.Equipes),
      },
      {
        path: 'configuracoes/financeiro',
        title: 'Categorias e centros de custo · Juridora',
        loadComponent: () =>
          import('./configuracoes/financeiro/classificacoes').then((m) => m.Classificacoes),
      },
      {
        path: 'configuracoes/auditoria',
        title: 'Auditoria · Juridora',
        loadComponent: () => import('./configuracoes/auditoria/auditoria').then((m) => m.Auditoria),
      },
      {
        path: 'configuracoes/dados',
        title: 'Dados do escritório · Juridora',
        loadComponent: () => import('./configuracoes/dados/dados').then((m) => m.Dados),
      },
      {
        path: 'perfil',
        title: 'Meu perfil · Juridora',
        loadComponent: () => import('./perfil/perfil').then((m) => m.Perfil),
      },
      {
        path: 'painel',
        title: 'Painel · Juridora',
        loadComponent: () => import('./painel/painel').then((m) => m.Painel),
      },
      {
        path: 'agenda',
        title: 'Agenda · Juridora',
        loadComponent: () => import('./agenda/agenda').then((m) => m.Agenda),
      },
      {
        path: 'atividades',
        title: 'Atividades · Juridora',
        loadComponent: () =>
          import('./atividades/lista-de-atividades/lista-de-atividades').then(
            (m) => m.ListaDeAtividades,
          ),
      },
      {
        path: 'atividades/nova',
        title: 'Nova atividade · Juridora',
        loadComponent: () =>
          import('./atividades/nova-atividade/nova-atividade').then((m) => m.NovaAtividade),
        canDeactivate: [(tela: NovaAtividade) => tela.podeSair()],
      },
      {
        path: 'atividades/:id/editar',
        title: 'Editar atividade · Juridora',
        loadComponent: () =>
          import('./atividades/nova-atividade/nova-atividade').then((m) => m.NovaAtividade),
        canDeactivate: [(tela: NovaAtividade) => tela.podeSair()],
      },
      {
        path: 'atividades/:id',
        title: 'Atividade · Juridora',
        loadComponent: () =>
          import('./atividades/detalhe-da-atividade/detalhe-da-atividade').then(
            (m) => m.DetalheDaAtividade,
          ),
      },
      {
        path: 'clientes',
        title: 'Clientes · Juridora',
        loadComponent: () =>
          import('./clientes/lista-de-clientes/lista-de-clientes').then((m) => m.ListaDeClientes),
      },
      {
        path: 'clientes/novo',
        title: 'Novo cliente · Juridora',
        loadComponent: () =>
          import('./clientes/novo-cliente/novo-cliente').then((m) => m.NovoCliente),
        canDeactivate: [(tela: NovoCliente) => tela.podeSair()],
      },
      {
        path: 'clientes/:id',
        title: 'Cliente · Juridora',
        loadComponent: () =>
          import('./clientes/ficha-do-cliente/ficha-do-cliente').then((m) => m.FichaDoCliente),
      },
      {
        path: 'clientes/:id/editar',
        title: 'Editar cliente · Juridora',
        loadComponent: () =>
          import('./clientes/novo-cliente/novo-cliente').then((m) => m.NovoCliente),
        canDeactivate: [(tela: NovoCliente) => tela.podeSair()],
      },
      {
        path: 'processos/novo',
        title: 'Novo processo · Juridora',
        loadComponent: () =>
          import('./processos/novo-processo/novo-processo').then((m) => m.NovoProcesso),
        canDeactivate: [(tela: NovoProcesso) => tela.podeSair()],
      },
      {
        path: 'processos/:id/editar',
        title: 'Editar processo · Juridora',
        loadComponent: () =>
          import('./processos/novo-processo/novo-processo').then((m) => m.NovoProcesso),
        canDeactivate: [(tela: NovoProcesso) => tela.podeSair()],
      },
      {
        path: 'processos/:id',
        title: 'Processo · Juridora',
        loadComponent: () =>
          import('./processos/ficha-do-processo/ficha-do-processo').then((m) => m.FichaDoProcesso),
      },
      {
        path: 'processos',
        title: 'Processos · Juridora',
        loadComponent: () =>
          import('./processos/lista-de-processos/lista-de-processos').then(
            (m) => m.ListaDeProcessos,
          ),
      },
      {
        path: '**',
        title: 'Página não encontrada · Juridora',
        loadComponent: () => import('./nucleo/layout/nao-encontrada').then((m) => m.NaoEncontrada),
      },
    ],
  },
];
