# 10 – Inventário de telas

Lista **todas as telas do Juridora**, as que já existem no código e as que faltam construir. Para cada uma, diz rota, objetivo, quem usa, permissão exigida, endpoints da API, conteúdo, estados, onde está a especificação e o que falta.

Este documento é o **índice de acompanhamento**: a especificação de UX de cada tela continua em [05-telas/](05-telas/README.md) e os padrões gerais em [04](04-padroes-de-interacao.md). Aqui fica o que é preciso para **planejar, construir e conferir** cada tela.

> **Atualizado em:** 17/12/2026, com base no código da `main` (PRs #8 a #72, todos mergeados), na especificação OpenAPI (`openapi/juridora-api.json`) e nos `@PreAuthorize` dos controllers do backend. As seções 5 e 6 guardam o detalhamento escrito antes de cada tela; as divergências do que foi construído estão na descrição de cada PR.

## Sumário

1. [Resumo](#1-resumo)
2. [Legenda e convenções](#2-legenda-e-convenções)
3. [Visão geral de todas as telas](#3-visão-geral-de-todas-as-telas)
4. [Fundação: o que toda tela usa](#4-fundação-o-que-toda-tela-usa)
5. [Telas criadas](#5-telas-criadas)
6. [Telas a criar](#6-telas-a-criar)
7. [Ordem de construção](#7-ordem-de-construção)
8. [Lacunas e divergências que afetam telas](#8-lacunas-e-divergências-que-afetam-telas)
9. [Como manter este inventário](#9-como-manter-este-inventário)

## 1. Resumo

| Situação | Telas | Quais |
|---|---|---|
| ✅ Criadas | 39 | Todas, de T01 a T39 (PRs #8 a #55, mergeados; ajustes posteriores nos PRs #56 a #72) |
| 🟨 Criadas em parte | 0 | — |
| ⬜ A criar | 0 | — |
| 🧩 Diálogos | 14 (todos cobertos) | D01, D03, D05–D08, D11 são diálogos; D04 (bloquear), D09 (parcelar) e D14 (nova categoria) ficaram dentro da própria tela; D10 (estorno) e D13 (sair sem salvar) usam a confirmação; D02 (limite do plano, em Clientes e Processos) e D12 (atalhos de teclado: `/`, `g`+letra, `n`, `?`) no PR #55 ([§6.8](#68-diálogos-e-painéis-compartilhados)) |

Cobertura das histórias de usuário com interface (HU05 a HU35): **todas têm tela**. HU01 a HU04 e HU11 são de infraestrutura e segurança e não têm tela própria (a HU11 aparece em todas, ao esconder o que a pessoa não pode fazer, e na página "sem acesso").

**O que ainda não foi feito:** nenhuma tela foi aberta no navegador durante a construção (só testes unitários e `ng build`); o bundle inicial passa do orçamento (≈534 kB para 500 kB, aviso do `ng build`); a diretiva `*jdSePode` e o interceptor de erros ([§4](#4-fundação-o-que-toda-tela-usa)) ficaram de fora por decisão.

## 2. Legenda e convenções

| Símbolo | Significado |
|---|---|
| ✅ | Criada, testada e com PR mergeado na `main` |
| 🟨 | Criada em parte; o que falta está descrito |
| ⬜ | A criar |
| 🧩 | Diálogo ou painel, não uma rota |
| ➖ | Decidido não fazer; o motivo está na linha |
| 🔒 | Rota protegida (exige sessão) |
| **Proposta** | Rota que não está no mapa de [02 §1](02-arquitetura-da-informacao.md#1-mapa-do-site-e-rotas) e precisa ser confirmada antes de construir. Hoje não há nenhuma: todas as rotas foram criadas e estão no mapa |

**Permissões:** os nomes são os do backend (`Permissao.java`). `PROPRIETARIO` quer dizer `hasRole('PROPRIETARIO')`, ou seja, só o dono do escritório. "Autenticado" quer dizer qualquer usuário com sessão. Quando a tela é aberta sem a permissão, a rota leva à página "sem acesso" e as ações sem permissão **não aparecem** ([04 §8](04-padroes-de-interacao.md#8-permissões-na-interface)).

**Endpoints:** citados pelo `operationId`, que é o nome da função no cliente gerado (`src/app/api/fn/...`). Toda chamada usa `api.invoke(funcao, parametros)`; nunca `HttpClient` com URL escrita à mão ([09 §2](09-implementacao-angular.md#2-mapeamento-padrão--mecanismo)).

**Pasta do código:** segue [09 §1](09-implementacao-angular.md#1-estrutura-de-pastas): `src/app/<area>/<tela>/`, em português, minúsculas e sem acentos.

## 3. Visão geral de todas as telas

| # | Tela | Rota | HU | Permissão para abrir | Situação | Especificação |
|---|---|---|---|---|---|---|
| T01 | Entrar | `/entrar` | HU06 | Pública | ✅ PR #8 | [autenticacao §2](05-telas/autenticacao.md#2-entrar-hu06) |
| T02 | Criar conta | `/criar-conta` | HU05 | Pública | ✅ PR #8 | [autenticacao §1](05-telas/autenticacao.md#1-criar-conta-cadastro-do-escritório-hu05) |
| T03 | Casca (cabeçalho e layout) | — | HU07 | Autenticado | ✅ PRs #9, #48–#51 | [02 §2](02-arquitetura-da-informacao.md#2-navegação) |
| T04 | Painel | `/painel` | HU26 | `DASHBOARD_VISUALIZAR` | ✅ PR #9 | [painel §1](05-telas/painel.md#1-painel-hu26) |
| T05 | Página não encontrada | `/**` | — | Autenticado | ✅ PR #9 | — |
| T06 | Sem acesso | `/sem-acesso` | HU11 | Autenticado | ✅ PR #46 | [04 §8](04-padroes-de-interacao.md#8-permissões-na-interface) |
| T07 | Agenda | `/agenda` | HU27 | `PROCESSO_VISUALIZAR` | ✅ PR #19 | [painel §2](05-telas/painel.md#2-agenda) |
| T08 | Lista de clientes | `/clientes` | HU13 | `CLIENTE_VISUALIZAR` | ✅ PR #10 | [clientes §1](05-telas/clientes.md#1-lista) |
| T09 | Novo cliente | `/clientes/novo` | HU13 | `CLIENTE_CRIAR` | ✅ PR #13 | [clientes §2](05-telas/clientes.md#2-novo--editar-cliente) |
| T10 | Editar cliente | `/clientes/:id/editar` | HU13 | `CLIENTE_EDITAR` | ✅ PR #14 | [clientes §2](05-telas/clientes.md#2-novo--editar-cliente) |
| T11 | Ficha do cliente | `/clientes/:id` | HU13, HU17, HU33 | `CLIENTE_VISUALIZAR` | ✅ PRs #15, #36 | [clientes §3](05-telas/clientes.md#3-ficha-do-cliente) |
| T12 | Lista de processos | `/processos` | HU14 | `PROCESSO_VISUALIZAR` | ✅ PR #12 | [processos §1](05-telas/processos.md#1-lista) |
| T13 | Novo processo | `/processos/novo` | HU14, HU15 | `PROCESSO_CRIAR` | ✅ PR #16 | [processos §2](05-telas/processos.md#2-novo--editar-processo) |
| T14 | Editar processo | `/processos/:id/editar` | HU14 | `PROCESSO_EDITAR` | ✅ PR #18 | [processos §2](05-telas/processos.md#2-novo--editar-processo) |
| T15 | Ficha do processo | `/processos/:id` | HU15, HU16, HU27, HU33 | `PROCESSO_VISUALIZAR` | ✅ PRs #17, #26, #27, #36, #47 | [processos §3](05-telas/processos.md#3-ficha-do-processo) |
| T16 | Atividades (Minhas, Fila, Todas/Quadro) | `/atividades` | HU20, HU21, HU28 | `ATIVIDADE_VISUALIZAR` | ✅ PR #20 | [atividades §1–3](05-telas/atividades.md#1-três-visões-da-mesma-lista) |
| T17 | Nova atividade | `/atividades/nova` | HU18 | `ATIVIDADE_CRIAR` | ✅ PR #21 | [atividades §4](05-telas/atividades.md#4-nova--editar-atividade) |
| T18 | Editar atividade | `/atividades/:id/editar` | HU18 | `ATIVIDADE_EDITAR` | ✅ PR #23 | [atividades §4](05-telas/atividades.md#4-nova--editar-atividade) |
| T19 | Detalhe da atividade | `/atividades/:id` | HU19, HU20, HU29, HU33 | `ATIVIDADE_VISUALIZAR` | ✅ PRs #22, #24 | [atividades §6](05-telas/atividades.md#6-detalhe-da-atividade) |
| T20 | Contas a receber | `/financeiro/a-receber` | HU23, HU24 | `FINANCEIRO_VISUALIZAR` | ✅ PR #28 | [financeiro §3](05-telas/financeiro.md#3-contas-a-receber-e-a-pagar-hu23-hu24-hu31) |
| T21 | Detalhe da conta a receber | `/financeiro/a-receber/:id` | HU24 | `FINANCEIRO_VISUALIZAR` | ✅ PR #30 | [financeiro §3](05-telas/financeiro.md#registrar-pagamento-hu24) |
| T22 | Contas a pagar | `/financeiro/a-pagar` | HU23, HU24 | `FINANCEIRO_VISUALIZAR` | ✅ PR #28 | [financeiro §3](05-telas/financeiro.md#3-contas-a-receber-e-a-pagar-hu23-hu24-hu31) |
| T23 | Detalhe da conta a pagar | `/financeiro/a-pagar/:id` | HU24 | `FINANCEIRO_VISUALIZAR` | ✅ PR #30 | [financeiro §3](05-telas/financeiro.md#registrar-pagamento-hu24) |
| T24 | Nova / editar conta | `/financeiro/a-receber/nova`, `/financeiro/a-pagar/nova` e `/:id/editar` | HU23 | `FINANCEIRO_CRIAR` / `FINANCEIRO_EDITAR` | ✅ PRs #29, #35 | [financeiro §3](05-telas/financeiro.md#nova-conta) |
| T25 | Honorários | `/financeiro/honorarios` | HU22 | `FINANCEIRO_VISUALIZAR` | ✅ PR #31 | [financeiro §4](05-telas/financeiro.md#4-honorários-hu22-e-contratos-hu31) |
| T26 | Ficha e formulário do honorário | `/financeiro/honorarios/:id`, `/novo`, `/:id/editar` | HU22 | `FINANCEIRO_VISUALIZAR` / `CRIAR` / `EDITAR` | ✅ PR #31 | [financeiro §4](05-telas/financeiro.md#4-honorários-hu22-e-contratos-hu31) |
| T27 | Contratos | `/financeiro/contratos` | HU31 | `FINANCEIRO_VISUALIZAR` | ✅ PR #32 | [financeiro §4](05-telas/financeiro.md#4-honorários-hu22-e-contratos-hu31) |
| T28 | Ficha e formulário do contrato | `/financeiro/contratos/:id`, `/novo`, `/:id/editar` | HU31, HU33 | `FINANCEIRO_VISUALIZAR` / `CRIAR` / `EDITAR` | ✅ PR #32 | [financeiro §4](05-telas/financeiro.md#4-honorários-hu22-e-contratos-hu31) |
| T29 | Caixa (receitas e despesas) | `/financeiro/caixa` | HU25 | `FINANCEIRO_VISUALIZAR` | ✅ PR #33 | [financeiro §5](05-telas/financeiro.md#5-caixa-receitas-e-despesas-hu25) |
| T30 | Relatórios | `/financeiro/relatorios` | HU32 | `FINANCEIRO_VISUALIZAR` | ✅ PR #34 | [financeiro §6](05-telas/financeiro.md#6-relatórios-hu32) |
| T31 | Notificações | `/notificacoes` | HU34 | Autenticado | ✅ PR #25 | [notificacoes-e-perfil §1](05-telas/notificacoes-e-perfil.md#1-notificações-hu34) |
| T32 | Meu perfil | `/perfil` | — | Autenticado | ✅ PRs #37, #53, #54 | [notificacoes-e-perfil §2](05-telas/notificacoes-e-perfil.md#2-meu-perfil) |
| T33 | Escritório | `/configuracoes/escritorio` | RN09 | Autenticado (editar: `PROPRIETARIO`) | ✅ PR #38 | [configuracoes §1](05-telas/configuracoes.md#1-escritório) |
| T34 | Usuários (lista, novo, ficha) | `/configuracoes/usuarios`, `/novo`, `/:id` e `/:id/editar` | HU08, HU10, HU30 | `USUARIO_VISUALIZAR` | ✅ PRs #39, #40 | [configuracoes §2](05-telas/configuracoes.md#2-usuários-hu08-hu30) |
| T35 | Grupos e permissões | `/configuracoes/grupos` | HU09 | `USUARIO_GRUPO_TROCAR` ou `USUARIO_PERMISSOES_CONFIGURAR` (editar: `USUARIO_PERMISSOES_CONFIGURAR`) | ✅ PR #41 | [configuracoes §3](05-telas/configuracoes.md#3-grupos-e-permissões-hu09) |
| T36 | Equipes | `/configuracoes/equipes` | HU28 | `ATIVIDADE_VISUALIZAR` (criar, editar, membros, excluir: `EQUIPE_CRIAR`, `_EDITAR`, `_MEMBROS_DEFINIR`, `_EXCLUIR`) | ✅ PRs #42, #66, #67 | [configuracoes §4](05-telas/configuracoes.md#4-equipes-hu28) |
| T37 | Categorias e centros de custo | `/configuracoes/financeiro` | HU31 | `FINANCEIRO_VISUALIZAR` | ✅ PR #43 | [configuracoes §5](05-telas/configuracoes.md#5-categorias-e-centros-de-custo-hu31) |
| T38 | Auditoria | `/configuracoes/auditoria` | HU12 | `AUDITORIA_VISUALIZAR` | ✅ PR #44 | [configuracoes §6](05-telas/configuracoes.md#6-auditoria-hu12) |
| T39 | Dados do escritório (backup e exportação) | `/configuracoes/dados` | HU35 | `PROPRIETARIO` | ✅ PR #45 | [configuracoes §7](05-telas/configuracoes.md#7-dados-do-escritório-backup-e-exportação-hu35) |

## 4. Fundação: o que toda tela usa

Peças que não são telas, mas que **cada tela nova depende**. Construí-las antes evita que cada tela reinvente a sua versão ([05-telas › Prioridade](05-telas/README.md#prioridade-de-construção)).

| Peça | Para quê | Situação | Onde fica / o que falta |
|---|---|---|---|
| Tema e tokens | Cores com contraste AA, fonte Inter, foco visível, movimento reduzido | ✅ | `src/styles.scss`: tokens `--jd-*` e overrides do Material em `light-dark()`; tema claro, escuro ou automático pela classe do `<html>`, escolhido em Meu perfil (`nucleo/layout/preferencias.ts`, PR #53). No escuro, as cores de estado não tiveram o contraste medido |
| Sessão e renovação | Token, renovação deslizante, aviso de expiração, perfil, sair | ✅ | `nucleo/sessao/sessao.ts` ([04 §7](04-padroes-de-interacao.md#7-sessão-e-autenticação)) |
| Guard de autenticação | Sem sessão → `/entrar?voltar=` | ✅ | `nucleo/sessao/autenticado.guard.ts` |
| Interceptor de autenticação | `Authorization: Bearer`; 401 → encerra a sessão | ✅ | `nucleo/http/autenticacao.interceptor.ts` |
| Leitura de Problem Details | Código `/problemas/<codigo>`, `campos`, `Retry-After` | ✅ | `nucleo/http/problema.ts` (`lerProblema`). Também lê o corpo que chega como texto: as operações sem resposta de sucesso (`DELETE`, `/desativar`) são geradas com `responseType: 'text'` |
| Rótulos de enums | Valor da API → texto e família de cor | 🟨 | `compartilhado/rotulos.ts`: prioridade, situação do processo, da atividade, da conta e do contrato, tipo de audiência, estado civil, forma de pagamento e tipo de honorário. Falta o teste que falha quando a API traz um valor novo ([09 §5](09-implementacao-angular.md#5-testes)) |
| Casca: cabeçalho e menu do usuário | Marca, nome, e-mail, Meu perfil, Sair, "Pular para o conteúdo" | ✅ | `nucleo/layout/casca.ts` |
| Casca: menu lateral | Navegação entre seções, só com as que a pessoa pode ver | ✅ | `mat-sidenav` em `casca.html` (PR #49): seções e Configurações; abaixo de 600 px vira gaveta com o botão de menu (só o ícone, rótulo "Menu" para leitor de tela) e barra inferior (Painel, Atividades, Agenda); no computador, `Esc` não fecha o menu (`disableClose`). Não visto no celular |
| Casca: busca global | "Cadê o processo do João?": clientes + processos em paralelo | ✅ | `nucleo/layout/busca-global.ts` (PR #48): até 5 de cada, cliente abre na aba Processos; atalho `/`, mostrado no campo |
| Casca: sino de notificações | Contador de não lidas | ✅ | `notificacoes/nao-lidas.ts`; a casca atualiza a cada navegação, a cada 60 s com a aba visível e ao voltar à aba (PRs #25 e #50) |
| Casca: trilha (breadcrumb) | "Clientes › Ana Souza" nas fichas | ✅ | Local em cada ficha e formulário (`<nav class="trilha">`), que já sabem o nome do registro |
| Guard de permissão | Rota sem permissão → página "sem acesso" | ✅ | `nucleo/sessao/permissao.guard.ts` (PR #46): `canActivateChild` com uma tabela de prefixos, as mesmas regras do menu. Confere só a permissão de **ver** a seção |
| Diretiva `*jdSePode` | Esconder ações sem permissão | ➖ | Não feita: as telas usam `@if (sessao.pode(...))`, que já cumpre o papel; trocar só reorganizaria código |
| Interceptor de erros | 403, 5xx e rede com mensagem padrão | ➖ | Não feito: cada tela trata o próprio erro com `lerProblema` e `ERRO_DE_REDE`; um interceptor global duplicaria as mensagens |
| Erros no formulário | `campos` da API → erro no campo certo | ✅ | `compartilhado/erros-de-formulario.ts` (`aplicarErrosNoFormulario`), usado nos formulários de cadastro; aceita caminhos como `telefones[0]` e `endereco.cep`. O 400 do domínio chega **sem** `campos` (ex.: "UF inválida.") e aparece no aviso do topo |
| Rascunho de formulário | Texto longo sobrevive ao fim da sessão | ✅ | `compartilhado/rascunho.ts` (PR #52), uma função em vez da diretiva `jdRascunho`: nova/editar atividade, comentário e movimentação. Sair apaga os rascunhos |
| Sair sem salvar | Confirmação ao deixar formulário alterado | ✅ | `canDeactivate` na rota chamando `podeSair()` da tela, que usa `confirmar()` só se o formulário estiver alterado; em todos os formulários de cadastro e em Grupos. Fechar a aba não pergunta |
| Título da página | `Página · Juridora` | ✅ | `nucleo/layout/titulo.ts` (PR #51): `TitleStrategy` própria; nas fichas, `Ana Souza · Clientes · Juridora`. As telas de edição ficam com o título da rota |
| `jd-badge` | Status com texto, cor e ícone | 🟨 | Cada lista tem o seu badge local, todos a partir de `rotulos.ts` (texto, família e ícone); não foi extraído um componente |
| `jd-estado` | Vazio, sem resultados, erro, sem permissão, não encontrado | 🟨 | Cada tela tem os estados locais com o mesmo visual (`.estado`); não foi extraído um componente |
| `jd-confirmacao` | Diálogo de ação destrutiva | ✅ | `compartilhado/confirmacao.ts`: `confirmar(dialog, { titulo, consequencia, rotuloConfirmar, alternativa? })` devolve `'confirmar' \| 'alternativa' \| undefined`. Foco inicial em Cancelar, `role="alertdialog"` |
| Paginador em português | "Itens por página", "1–20 de 87" | ✅ | `compartilhado/paginador.ts`. Fica nos `providers` de cada lista, não no `app.config`: lá o paginador entraria no carregamento inicial (+200 kB) |
| `jd-linha-tempo` | Movimentações, histórico, auditoria | 🟨 | Movimentações e histórico da atividade têm listas próprias; a auditoria usa `<details>` com diff. Sem componente comum |
| `jd-upload` | Documentos de cliente, processo, atividade e contrato | ✅ | `compartilhado/documentos/`: listar, anexar, baixar e excluir, nas quatro fichas |
| `jd-seletor-entidade` | Autocomplete de cliente, processo ou usuário | 🟨 | Autocompletes locais em Nova atividade, Novo processo e nos formulários do financeiro; sem componente comum |
| Formatos e máscaras | CPF/CNPJ, CNJ, telefone, CEP, moeda, data relativa | ✅ | `compartilhado/formatos.ts`: CPF/CNPJ (inclusive alfanumérico), telefone, CNJ, moeda, leitura de valor e data relativa (`quando`), com pipes `documento` e `telefone`; o CEP é formatado dentro de Novo cliente. Os formulários pontuam **ao sair do campo** |
| Validadores | Mesmas regras do backend antes do envio | ✅ | `compartilhado/validadores.ts`: CPF, CNPJ numérico e alfanumérico (IN RFB 2.229/2024), telefone (10 a 13 dígitos) e CEP (8 dígitos), com teste |

## 5. Telas criadas

### T01 – Entrar ✅

| Item | Detalhe |
|---|---|
| Rota | `/entrar` (pública) · título "Entrar · Juridora" |
| HU / persona | HU06 · todos os usuários |
| Código | `src/app/autenticacao/entrar/entrar.ts`, `entrar.html`, estilo comum em `autenticacao/autenticacao.scss` |
| API | `entrar` (`POST /api/autenticacao/login`) → `token`, `tipo`, `expiraEm` (segundos) |
| Campos | E-mail (`autocomplete="username"`), Senha (`current-password`, botão "Mostrar senha" com `aria-pressed`) |
| Parâmetros de URL | `?voltar=/rota` (volta à rota depois de entrar; só caminhos internos) · `?motivo=sessao-expirada` ou `saiu` (faixa informativa) |
| PR | #8 |

**Comportamento:**

| Situação | O que a tela faz |
|---|---|
| Campos vazios ou e-mail inválido | Não envia; mostra o erro em cada campo e põe o foco no primeiro inválido |
| 401 `credenciais-invalidas` | Faixa "E-mail ou senha incorretos." (não diz qual dos dois errou). Mantém o e-mail, limpa a senha e foca nela |
| 429 `muitas-tentativas` | "Muitas tentativas. Por segurança, aguarde N minutos e tente de novo." O botão vira "Tente de novo em m:ss" (contagem pelo `Retry-After`) e fica desabilitado, mas focável |
| Rede ou 5xx | "Não foi possível falar com o servidor. Verifique sua conexão e tente de novo." |
| Sucesso | Inicia a sessão e vai para `voltar` ou `/painel` |

**Testes:** `entrar.spec.ts` (formulário vazio, sucesso, 401, 429, rotas de volta seguras).
**Pendências:** nenhuma da tela. A tela **não mostra** "Esqueci minha senha", porque o backend não tem recuperação de senha ([§8](#8-lacunas-e-divergências-que-afetam-telas)).

### T02 – Criar conta ✅

| Item | Detalhe |
|---|---|
| Rota | `/criar-conta` (pública) · "Criar conta · Juridora" |
| HU / persona | HU05 · Helena (proprietária, primeiro acesso) |
| Código | `src/app/autenticacao/criar-conta/` |
| API | `cadastrarEscritorio` (`POST /api/autenticacao/cadastro`) → 201; depois `entrar` com as mesmas credenciais |
| Campos (todos obrigatórios, iguais à API) | Nome do escritório (até 200), Seu nome (até 200), E-mail (até 254), Senha (8 a 72, dica "Mínimo de 8 caracteres.", mostrar/ocultar). Sem "confirmar senha" |
| PR | #8 |

**Comportamento:** 409 `email-ja-cadastrado` aparece no campo e-mail com link [Entrar]; 400 `dados-invalidos` põe cada mensagem de `campos` no campo certo; depois do 201 faz o login automático e abre o painel.
**Testes:** `criar-conta.spec.ts` (cria e entra, e-mail repetido, erro de validação da API).
**Pendências:** o texto "Ao criar a conta, você concorda com os Termos e a Política de privacidade" ([autenticacao §1](05-telas/autenticacao.md#1-criar-conta-cadastro-do-escritório-hu05)) espera os dois documentos existirem.

### T03 – Casca da área autenticada ✅

| Item | Detalhe |
|---|---|
| Rota | Rota-mãe `''` com `autenticadoGuard` e `permissaoGuard` (`canActivateChild`); as telas logadas são filhas dela |
| HU | HU07 (Sair) |
| Código | `src/app/nucleo/layout/casca.ts`, `casca.html`, `casca.scss`, `busca-global.ts`, `titulo.ts`, `preferencias.ts` |
| API | `consultarPerfil` (`GET /api/perfil`, guardado em `Sessao.perfil`); `sair` (`POST /api/autenticacao/sair`); `contarNaoLidas`; `listarCliente` e `listarProcesso` (busca) |
| Conteúdo | Link "Pular para o conteúdo"; cabeçalho fixo com a marca, a busca global (até 320 px; encolhe para o cabeçalho caber em 320 px), o sino (a 20 px da busca, o raio do botão) e o menu do usuário (só o ícone abaixo de 600 px; nome; e-mail; Meu perfil; Atalhos de teclado, só a partir de 600 px; Sair); menu lateral com as seções e as Configurações, filtrado por permissão; no celular, gaveta e barra inferior; `<main id="conteudo">` com largura máxima de 1.200 px |
| PR | #9 (casca), #48 (busca), #49 (menu lateral), #50 (sino a cada 60 s), #51 (título) |

**Pendências:** ver o layout no celular (cabeçalho com a busca e a barra inferior sobre rodapés fixos) e o atalho `?` (D12).

### T04 – Painel ✅

| Item | Detalhe |
|---|---|
| Rota | `/painel` (🔒) · "Painel · Juridora" · destino padrão depois do login |
| HU / personas | HU26 · Helena ("como está o escritório"), Rafael e Lucas ("o que é para hoje"), Carla (financeiro) |
| Permissão | `DASHBOARD_VISUALIZAR`; o bloco financeiro só com `FINANCEIRO_VISUALIZAR` (a API devolve `financeiro: null`) |
| Código | `src/app/painel/painel.ts`, `painel.html`, `painel.scss` |
| API | `consultarPainel` (`GET /api/painel?dataDe=&dataAte=`), uma chamada; o período só afeta receitas, despesas e saldo |
| PR | #9 |

**Blocos (da mais urgente à menos):**

| Bloco | Conteúdo | Leva a |
|---|---|---|
| Saudação | "Boa tarde, Helena. Hoje é segunda-feira, 7 de dezembro." (data do servidor) | — |
| ① Exige atenção | Prazos processuais vencidos, atividades atrasadas, valores a receber e a pagar em atraso. **Some quando não há nada** | `/agenda`, `/atividades`, `/financeiro/a-receber?status=ATRASADA`, `/financeiro/a-pagar?status=ATRASADA` |
| ② Minhas atividades | As 5 primeiras pendentes (de N), com prioridade (ícone + texto) e prazo relativo | `/atividades/:id`, `/atividades` |
| ③ Agenda | Contagem dos prazos processuais (vencidos e próximos) e lista das próximas audiências | `/processos/:id?aba=prazos`, `/agenda` |
| ④ Escritório | Clientes ativos; processos ativos e suspensos; atividades pendentes e atrasadas | `/clientes`, `/processos?status=…`, `/atividades` |
| ⑤ Financeiro | Receitas, despesas, saldo, a receber, a pagar (com atrasado) e contas vencendo; seletor Este mês / Mês anterior | `/financeiro/caixa`, `/financeiro/a-receber`, `/financeiro/a-pagar` |

**Estados:** carregando (blocos cinza com `aria-busy`), erro com [Tentar de novo], 403 explicado, primeiro acesso ("Primeiros passos": cliente, processo, atividade, com "Dispensar" lembrado por usuário).
**Testes:** `painel.spec.ts` (faixa de atenção e links, blocos, faixa oculta, financeiro oculto, primeiros passos, 403, datas relativas, mês anterior).
**Pendências:**
- Período personalizado e "Convide sua equipe" nos primeiros passos ([painel §1](05-telas/painel.md#estados)).
- Não foi conferido no navegador nem com leitor de tela.

### T05 – Página não encontrada ✅

| Item | Detalhe |
|---|---|
| Rota | `**` dentro da casca (🔒) · "Página não encontrada · Juridora" |
| Código | `src/app/nucleo/layout/nao-encontrada.ts` |
| Conteúdo | "Página não encontrada" · "O endereço não existe ou esta seção ainda não está disponível." · [Voltar ao painel] |
| PR | #9 |

**Pendências:** quando todas as seções existirem, trocar o texto para só "O endereço não existe." e usar o `jd-estado` (tipo `nao-encontrado`).

### T08 – Lista de clientes ✅

| Item | Detalhe |
|---|---|
| Rota / HU | `/clientes` (🔒) · "Clientes · Juridora" · HU13 |
| Permissão | `CLIENTE_VISUALIZAR` (403 → "Você não tem acesso aos clientes"); [+ Novo cliente] com `CLIENTE_CRIAR`; Editar, Desativar e Reativar com `CLIENTE_EDITAR`; Excluir com `CLIENTE_EXCLUIR`. Sem nenhuma das duas, o botão ⋮ não aparece |
| Código | `src/app/clientes/lista-de-clientes/` (`.ts`, `.html`, `.scss`, `.spec.ts`) |
| PR | #10 |
| API | `listarCliente` (`busca`, `situacao`, `page`, `size`; ordem padrão por nome); `desativarCliente`, `reativarCliente`, `excluirCliente`; `consultarEscritorio` + `listarCliente(situacao=TODOS, size=1)` uma vez, para o uso do plano |
| Filtros na URL | `?busca=&situacao=DESATIVADO\|TODOS&page=&size=10\|50` (padrão: Ativos, página 0, 20 por página). Voltar no navegador restaura a lista |
| Colunas | Nome (ícone PF/PJ com rótulo "Pessoa física"/"Pessoa jurídica" + link para a ficha), CPF/CNPJ formatado, telefone principal (link `tel:`), Situação (só fora do filtro Ativos), ⋮ |
| Busca | Campo "Buscar por nome, CPF ou CNPJ", aplicada 300 ms depois da digitação, sem botão |
| Situação | `mat-button-toggle` Ativos · Desativados · Todos |

**Comportamento:**
- A linha inteira abre a ficha; o link do nome faz o mesmo pelo teclado.
- **Desativar** e **Reativar** são diretos, sem diálogo, com aviso "Cliente desativado. [Desfazer]".
- **Excluir** abre a confirmação "Excluir o cliente Ana Souza?", que oferece [Desativar] como saída mais segura (só para cliente ativo).
- Se o backend recusar a exclusão (422: processos, contratos, contas ou honorários), aparece a mensagem da API com [Desativar].
- **Faixa do plano** a partir de 80% (família Informação): "Você usou 42 de 50 clientes do plano…".
- Ao refiltrar, a tabela atual continua na tela com uma barra de progresso; respostas antigas que chegam depois de um filtro mais novo são descartadas.

**Estados:**
- carregando (5 linhas cinza com `aria-busy`);
- vazio (só quando o escritório não tem nenhum cliente, ativo ou desativado), com [Cadastrar o primeiro cliente];
- sem resultados ("Nenhum cliente encontrado para “joão”." / "Nenhum cliente desativado."), com [Limpar filtros] e [Cadastrar cliente “joão”] (`/clientes/novo?nome=`);
- erro com [Tentar de novo], mantendo os filtros;
- 403.

**Testes:** `lista-de-clientes.spec.ts` (8):
- formatação e colunas;
- ações escondidas sem permissão;
- vazio;
- sem resultados com busca;
- faixa do plano;
- 403;
- desativar com desfazer;
- exclusão recusada oferecendo desativar.

`formatos.spec.ts` (2) testa CPF/CNPJ e telefone.

**Pendências:**
- Ordenar pela coluna Nome (a API aceita `sort=nome|tipo|documento`).
- No limite do plano, o diálogo D02 ao clicar em [+ Novo cliente].
- [Ver processos] na exclusão recusada, que depende da lista de processos filtrada por cliente.
- Não foi conferida no navegador nem com leitor de tela.

### T09 – Novo cliente ✅

| Item | Detalhe |
|---|---|
| Rota / HU | `/clientes/novo` (🔒) · "Novo cliente · Juridora" · HU13 · meta: cliente PF em menos de 90 s (H1) |
| Permissão | `CLIENTE_CRIAR`. Sem ela, a tela explica e oferece [Voltar aos clientes] em vez do formulário |
| Código | `src/app/clientes/novo-cliente/` (`.ts`, `.html`, `.scss`, `.spec.ts`); rota com `canDeactivate` em `app.routes.ts` |
| API | `cadastrarCliente` (`POST /api/clientes`) |
| Entrada | `?nome=` (de "Cadastrar cliente “termo”" na lista) já preenche o nome |

**Campos (limites iguais aos do `ClienteRequest`):**

| Campo | Obrigatório | Regra na tela |
|---|---|---|
| Tipo | Sim | Pessoa física · Pessoa jurídica (`mat-button-toggle`, PF marcado) |
| Nome completo / Razão social | Sim | Rótulo muda com o tipo; até 200 caracteres; espaços das pontas removidos |
| CPF / CNPJ | Sim | Mesmo campo; ao trocar o tipo, o valor fica e é conferido de novo. Dígito verificador como no backend (CNPJ alfanumérico aceito). Pontuado ao sair; enviado sem pontuação e em maiúsculas |
| Telefones | 1 a 5 | Lista com [Adicionar outro telefone] e [Remover telefone N]; com DDD, 10 a 13 dígitos; pontuado ao sair; enviado só com dígitos |
| E-mail | Não | Formato de e-mail; até 254 |
| Qualificação | Não | Painel recolhido, **só para PF**: nacionalidade (60), estado civil (opções da API), profissão (100). Em PJ, o grupo é desabilitado e não vai no envio; se já estava preenchido, aparece "Qualificação só se aplica a pessoa física e não será enviada." |
| Endereço | Não | Painel recolhido: CEP (8 dígitos, pontuado ao sair), logradouro, número, complemento, bairro, cidade, UF (lista das 27). Só é enviado se algum campo foi preenchido |

**Envio e erros:**
- Com campo inválido, nada é enviado: os erros aparecem e o foco vai ao primeiro, abrindo o painel recolhido se o erro estiver nele.
- 409 `documento-ja-cadastrado` no campo, com [Abrir cadastro], que leva à lista filtrada pelo documento, com desativados.
- 400 com `campos` em cada campo. 400 sem `campos`, 403, 422 `limite-do-plano` e erros de rede aparecem no aviso do topo (`role="alert"`).
- Sucesso: "Cliente cadastrado." e volta à lista filtrada pelo documento do novo cliente.
- Cancelar ou sair com algo preenchido pergunta "Sair sem cadastrar o cliente?".

**Testes:** `novo-cliente.spec.ts` (7):
- PF só com os obrigatórios;
- PJ com rótulos e sem a qualificação;
- CPF inválido não envia;
- 409 no campo;
- 400 em `telefones[0]`;
- `?nome=`;
- sair sem salvar.

`validadores.spec.ts` (2) testa CPF e CNPJ, inclusive o alfanumérico.

**Pendências:**
- Ir para a ficha (T11) depois de cadastrar, quando ela existir.
- O CEP não preenche o endereço: falta decidir o serviço ([§8](#8-lacunas-e-divergências-que-afetam-telas)).
- O limite do plano usa o aviso do topo em vez do diálogo D02.
- Não há rascunho.
- Não foi conferido no navegador, nem medido o tempo da meta H1.

### T12 – Lista de processos ✅

| Item | Detalhe |
|---|---|
| Rota / HU | `/processos` (🔒) · "Processos · Juridora" · HU14 · link "Processos" no cabeçalho com `PROCESSO_VISUALIZAR` |
| Permissão | `PROCESSO_VISUALIZAR` (403 → "Você não tem acesso aos processos"); [+ Novo processo] com `PROCESSO_CRIAR` |
| Código | `src/app/processos/lista-de-processos/` (`.ts`, `.html`, `.scss`, `.spec.ts`); `STATUS_PROCESSO` em `compartilhado/rotulos.ts` |
| PR | #12 |
| API | `listarProcesso` (`busca` cobre CNJ, classe, assunto e **nome do cliente**; `status`; `sort`; `page`; `size`); `consultarEscritorio` + `listarProcesso(size=1)` uma vez, para o uso do plano |
| Filtros na URL | `?busca=&status=SUSPENSO\|DESATIVADO\|TODOS&sort=campo,asc\|desc&page=&size=10\|50` (padrão: Ativos, ordem da API, página 0, 20 por página). `TODOS` não envia `status`; `sort` fora de `numeroCnj`, `tribunal`, `status`, `dataDistribuicao` é ignorado |
| Colunas | Número CNJ (link para a ficha, fonte tabular), Clientes (até 2 com link para a ficha do cliente; os demais em "+N", com os nomes no `title`), Classe / assunto (até 2 linhas, texto completo no `title`), Tribunal, Status (badge Ativo · Suspenso · Desativado), Distribuição (`dd/MM/aaaa`). Ordenáveis: Número, Tribunal, Status, Distribuição |
| Busca | Campo "Buscar por número, classe, assunto ou cliente", aplicada 300 ms depois da digitação |
| Status | `mat-button-toggle` Todos · Ativos · Suspensos · Desativados |

**Comportamento:** como a lista de clientes: a linha inteira abre a ficha, ao refiltrar a tabela fica com barra de progresso e respostas antigas são descartadas. Sem menu de ações na linha: suspender, desativar e excluir ficam na ficha (T15).

**Estados:** carregando, vazio (nenhum processo no escritório) com [Cadastrar o primeiro processo], sem resultados com [Limpar filtros], erro com [Tentar de novo], 403 e faixa do plano a partir de 80%.

**Testes:** `lista-de-processos.spec.ts` (4):
- colunas, com até dois clientes e "+N";
- busca, status e ordenação da URL levados à API;
- sem resultados com busca;
- 403.

**Pendências:**
- O cliente desativado não é marcado na coluna Clientes: a API não informa a situação ([§8](#8-lacunas-e-divergências-que-afetam-telas)).
- Ordenar por `cadastradoEm` (a API aceita, mas não há coluna).
- No limite do plano, o diálogo D02 ao clicar em [+ Novo processo].
- Não foi conferida no navegador nem com leitor de tela.

## 6. Telas a criar

> **Todas as telas desta seção já foram construídas** (situação e PRs em [§3](#3-visão-geral-de-todas-as-telas)). As fichas abaixo ficam como o planejamento usado na construção; o que mudou em relação a elas está na descrição de cada PR.

Cada ficha traz o mínimo para construir a tela sem voltar ao backend: rota, permissões, endpoints, campos obrigatórios, estados e dependências. O **porquê** de cada decisão está na especificação linkada.

### 6.1 Geral

#### T06 – Sem acesso ✅

- **Rota:** `/sem-acesso`, aberta pelo `permissaoGuard`.
- **Conteúdo:** "Você não tem acesso a esta página." · "Fale com o proprietário do escritório para pedir acesso." · [Voltar ao painel] · link "Ver o que posso fazer" (T32).
- **Depende de:** `permissaoGuard`, `jd-estado`.

#### T07 – Agenda ✅

| Item | Detalhe |
|---|---|
| Rota / HU | `/agenda` · HU27 |
| Personas | Carla e Rafael: "o que vence esta semana?" |
| Permissão | `PROCESSO_VISUALIZAR` |
| API hoje | `consultarPainel` → `agenda` (audiências até 7 dias, **só a contagem** dos prazos) |
| Conteúdo | Agrupada por dia (Vencidos · Hoje · dias seguintes); ● prazo e ◆ audiência, com texto; filtro Todos / Prazos / Audiências e "Só os meus"; [Cumprir] em prazo pendente com [Desfazer] (`cumprir`, `reabrirPrazo`) |
| Estados | Vazio ("Nada agendado até dd/MM"), carregando, erro |
| Bloqueio | **Não dá para listar prazos de todos os processos** com a API atual. Construir só com audiências e contagem, ou esperar `GET /api/agenda?de=&ate=` ([§8](#8-lacunas-e-divergências-que-afetam-telas)) |

### 6.2 Clientes

A lista (T08) já foi criada: ver [§5](#t08--lista-de-clientes-).

#### T10 – Editar cliente ✅

O Novo cliente (T09) já foi criado: ver [§5](#t09--novo-cliente-). A edição reaproveita o mesmo formulário, carregando com `buscarCliente` e enviando com `alterarCliente`; o que muda está nas regras abaixo.


| Item | Detalhe |
|---|---|
| Rotas / HU | `/clientes/:id/editar` · HU13 |
| Permissão | `CLIENTE_EDITAR` |
| API | `cadastrarCliente`, `alterarCliente`, `buscarCliente` (para editar) |
| Obrigatórios (API) | `tipo` (PF/PJ), `nome`, `documento`, `telefones` (1 a 5) |
| Opcionais | E-mail; qualificação **só de PF** (nacionalidade, estado civil, profissão; enviar em PJ dá 400); endereço com CEP primeiro |
| Regras | Trocar PF/PJ muda rótulo e máscara do mesmo campo; dígito verificador de CPF/CNPJ ao sair do campo; 409 `documento-ja-cadastrado` no campo com [Abrir cadastro]; 422 `limite-do-plano` em diálogo |
| Estados | Enviando, erro por campo, sair sem salvar pede confirmação |
| Meta | Cliente PF cadastrado em menos de 90 s (H1) |
| Depende de | Máscaras de CPF/CNPJ, telefone e CEP; `aplicarErrosNoFormulario`; guard de sair sem salvar |

#### T11 – Ficha do cliente ✅

| Item | Detalhe |
|---|---|
| Rota / HU | `/clientes/:id` (aba na URL: `?aba=`) · HU13, HU17, HU33 |
| Permissão | `CLIENTE_VISUALIZAR`; aba Financeiro com `FINANCEIRO_VISUALIZAR`; anexar e excluir documento com `CLIENTE_EDITAR` |
| Cabeçalho | Nome, tipo, documento, telefone, e-mail, situação, "cliente desde"; [Editar] e ⋮ (Desativar/Reativar, Excluir, Ver histórico de alterações) |
| Abas e API | **Dados** (`buscarCliente`) · **Processos** (`listarProcessosDoCliente`, com [+ Novo processo para este cliente]) · **Financeiro** (`listarContaReceber`, `listarHonorario`, `listarContrato` filtrados por cliente, com resumo "Em aberto · Atrasado · Recebido no ano") · **Documentos** (`listarDocumentosDoCliente`, `anexarDocumentosDoCliente`, `baixarDocumentosDoCliente`, `excluirDocumentosDoCliente`) |
| Estados | Não encontrado (404) com [Voltar para a lista]; cliente desativado com faixa e [Reativar] |
| Depende de | Trilha, abas com URL, `jd-upload`, `jd-badge`, auditoria filtrada (T38) |

### 6.3 Processos

#### T13 / T14 – Novo e editar processo ✅

| Item | Detalhe |
|---|---|
| Rotas / HU | `/processos/novo`, `/processos/:id/editar` · HU14, HU15 |
| Permissão | `PROCESSO_CRIAR` / `PROCESSO_EDITAR` |
| API | `cadastrarProcesso` e depois `definirClientes` e `definirAdvogados`; `alterarProcesso`, `buscarProcesso` |
| Obrigatório | Só `numeroCnj` (20 dígitos, máscara ao sair, dígito verificador módulo 97) |
| Opcionais | Classe, assunto, vara, comarca, distribuição (não futura nem anterior ao ano do número), valor da causa, clientes (ativos), advogados (padrão: quem cadastra, se for advogado) |
| Regras | 409 `numero-cnj-ja-cadastrado` com [Abrir processo]; se `definirClientes`/`definirAdvogados` falhar, o processo continua criado e a ficha abre na aba Envolvidos com o aviso. Vindo da ficha do cliente, o cliente já vem selecionado (`?cliente=`) |
| Meta | Menos de 2 min (H2) |
| Depende de | `jd-seletor-entidade` (cliente e usuário), máscara CNJ, máscara de moeda |

#### T15 – Ficha do processo ✅

| Item | Detalhe |
|---|---|
| Rota / HUs | `/processos/:id?aba=` · HU15, HU16, HU27, HU33 |
| Permissão | `PROCESSO_VISUALIZAR`; mudanças nas abas com `PROCESSO_EDITAR`; aba Financeiro com `FINANCEIRO_VISUALIZAR`; aba Atividades com `ATIVIDADE_VISUALIZAR` |
| Cabeçalho | CNJ, classe, tribunal, vara, comarca, status; clientes e advogados; **próximo prazo** (com [Cumprir]) e **próxima audiência**; [Editar] e ⋮ (Suspender `suspender`, Reativar `reativarProcesso`, Desativar `desativarProcesso`, Excluir `excluirProcesso`) |

| Aba | API | O que tem |
|---|---|---|
| Resumo | `buscarProcesso` | Dados do processo |
| Envolvidos (HU15) | `listarEnvolvidos`, `definirClientes`, `definirAdvogados`, `listarPartes`, `adicionarParte`, `alterarParte`, `removerParte` | Chips de clientes e advogados; partes agrupadas por polo ("Polo ativo — autor"); diálogo de parte |
| Movimentações (HU16) | `listarMovimentacao`, `registrarMovimentacao`, `alterarMovimentacao`, `removerMovimentacao` | Linha do tempo `<ol>`; formulário inline (data ≤ hoje, até 2.000 caracteres, rascunho); bloqueado se o processo não estiver ativo (`processo-nao-ativo`) |
| Prazos e audiências (HU27) | `listarPrazo`, `registrarPrazo`, `alterarPrazo`, `cumprir`, `cancelarPrazo`, `reabrirPrazo`, `removerPrazo`; `listarAudiencia`, `agendar`, `alterarAudiencia`, `realizar`, `cancelarAudiencia`, `reabrirAudiencia`, `removerAudiencia` | Lista única por data; filtro por tipo e status; badge "Vencido"; data relativa + absoluta; "Entrar na sala virtual" quando o local é link; aviso "Fulano será notificado" |
| Atividades | `listarAtividade` com `processoId` | Lista + [+ Nova atividade neste processo] |
| Financeiro | Honorários, contratos e contas a receber filtrados por processo | Resumo de valores |
| Documentos | `listarDocumentosDoProcesso`, `anexarDocumentosDoProcesso`, `baixarDocumentosDoProcesso`, `excluirDocumentosDoProcesso` | `jd-upload` |

**Depende de:** `jd-linha-tempo`, `jd-upload`, `jd-confirmacao`, diálogos de parte, prazo e audiência, rascunho.

### 6.4 Atividades

#### T16 – Atividades: Minhas, Fila e Todas ✅

| Item | Detalhe |
|---|---|
| Rota / HUs | `/atividades?visao=minhas\|fila\|todas` · HU20, HU21, HU28 |
| Permissão | `ATIVIDADE_VISUALIZAR`; mudar status: responsável **ou** `ATIVIDADE_EDITAR`; [Assumir]: `ATIVIDADE_VISUALIZAR` e ser membro da equipe |
| API | `listarAtividade` (`responsavel=eu\|<id>\|nenhum`, `equipe=<id>\|minhas`, `status`, `prioridade`, `clienteId`, `processoId`); `iniciar`, `concluir`, `retomar`, `assumir`; `listarEquipe` (para saber se mostra a Fila) |
| Minhas | Agrupada por urgência (Atrasadas · Hoje · Esta semana · Depois · Sem prazo); ação de status mais provável na linha; concluir otimista com [Reabrir] |
| Fila | Só para membros de equipe, com contador e [Assumir] |
| Todas | Quadro por status (sem coluna "Cancelada"); arrastar só para colunas válidas; menu ⋮ como alternativa ao arrastar (WCAG 2.5.7); no celular vira abas por status |
| Estados | "Nada pendente para você." com link para a fila; sem resultados; carregando; erro; 422 `transicao-de-status-invalida` recarrega o cartão |

#### T17 / T18 – Nova e editar atividade ✅

| Item | Detalhe |
|---|---|
| Rotas / HU | `/atividades/nova`, `/atividades/:id/editar` · HU18 |
| Permissão | `ATIVIDADE_CRIAR` / `ATIVIDADE_EDITAR`; [Criar e delegar…] com `ATIVIDADE_DELEGAR` |
| API | `criarAtividade`, `alterarAtividade`, `buscarAtividade` |
| Obrigatório | Só `titulo` |
| Opcionais | Prazo, prioridade (toggle, padrão Média), descrição (até 5.000, com rascunho), tipo, processo (não desativado), cliente (ativo; sugerido a partir do processo) |
| Regras | "Responsável: você." dito na tela (a API atribui a quem cria). Vindo de um processo, ele já vem preenchido (`?processo=`) |

#### T19 – Detalhe da atividade ✅

| Item | Detalhe |
|---|---|
| Rota / HUs | `/atividades/:id?aba=` · HU19, HU20, HU29, HU33 |
| Permissão | `ATIVIDADE_VISUALIZAR`; comentar: `ATIVIDADE_VISUALIZAR`; anexar: `ATIVIDADE_EDITAR`; excluir: `ATIVIDADE_EXCLUIR`; delegar: `ATIVIDADE_DELEGAR` |
| Cabeçalho | Título, status, prioridade, prazo, responsável, equipe, processo, cliente; botão primário = próxima transição; ⋮ com Bloquear, Delegar, Editar, Cancelar, Excluir |
| API | `buscarAtividade`; transições `iniciar`, `concluir`, `reabrirAtividade`, `retomar`, `bloquear`, `desbloquear`, `cancelarAtividade`; `delegar`; `excluirAtividade` |
| Abas | **Comentários** (`listarComentario`, `comentar`; ordem de conversa, campo fixo com rascunho) · **Histórico** (`consultarHistoricoDaAtividade`, em linguagem natural) · **Documentos** (`listarDocumentosDaAtividade` etc.) |
| Regras | Bloqueada mostra a faixa com o motivo (último comentário) e [Desbloquear]. Bloquear pede o motivo e faz **duas chamadas**: `bloquear` e `comentar` |

### 6.5 Financeiro

Todas as telas do financeiro exigem `FINANCEIRO_VISUALIZAR` e ficam sob abas locais: **A receber · A pagar · Honorários · Contratos · Caixa · Relatórios** ([financeiro §2](05-telas/financeiro.md#2-navegação-da-seção)). Criar exige `FINANCEIRO_CRIAR`, editar `FINANCEIRO_EDITAR`, excluir `FINANCEIRO_EXCLUIR` e registrar ou estornar pagamento `FINANCEIRO_PAGAMENTO_REGISTRAR`.

#### T20 / T22 – Contas a receber e a pagar ✅

| Item | Detalhe |
|---|---|
| Rotas / HUs | `/financeiro/a-receber`, `/financeiro/a-pagar` · HU23, HU24 |
| API | `listarContaReceber` / `listarContaPagar` (status, vencimento de/até, cliente, categoria); `cancelarContaReceber`/`Pagar`, `excluirContaReceber`/`Pagar`, `classificarContaReceber`/`Pagar` |
| Colunas | Vencimento, Descrição, Cliente (ou Fornecedor), Valor, Saldo (com barra se parcial), Status, ⋮ |
| Topo | Totais da seleção: "Em aberto R$ X · Atrasado R$ Y · N contas"; [Parcelar] e [+ Nova conta] |
| Filtro padrão | Abertas e atrasadas, vencimento no mês; aceita `?status=ATRASADA` do painel |
| Ação na linha | [Registrar recebimento] / [Registrar pagamento] |
| Regras | Conta com pagamentos não é excluída (`conta-com-pagamentos`) → oferecer [Cancelar conta]; parcela não é excluída sozinha (`parcela-de-parcelamento`) |

#### T21 / T23 – Detalhe da conta ✅

- **Rotas:** `/financeiro/a-receber/:id`, `/financeiro/a-pagar/:id`.
- **API:** `buscarContaReceber`/`Pagar`, `listarPagamentosDaContaReceber`/`Pagar`, `estornarPagamentoDaContaReceber`/`Pagar`, `buscarParcelamentoReceber`/`Pagar`.
- **Conteúdo:** dados da conta, honorário de origem (link), parcelamento (se houver, com as irmãs), lista de pagamentos com [Estornar] (confirmação explicando que a receita sai do caixa).

#### T24 – Nova / editar conta ✅

- **Rotas:** `/financeiro/a-receber/nova`, `/financeiro/a-pagar/nova`, `/:id/editar` (páginas, não diálogos).
- **API:** `registrarContaReceber`/`Pagar`, `alterarContaReceber`/`Pagar`.
- **Obrigatórios:** a receber: cliente (ativo), descrição, valor, vencimento; a pagar: fornecedor, descrição, valor, vencimento.
- **Opcionais:** honorário (a receber, do mesmo cliente; preenche o cliente e mostra quanto ainda cabe), categoria do tipo certo (com "+ Nova categoria"), centro de custo.
- **Regra:** conta paga ou cancelada não é editável (`conta-nao-editavel`), mas pode ser **classificada**.

#### T25 / T26 – Honorários ✅

- **API:** `listarHonorario`, `buscarHonorario`, `registrarHonorario`, `alterarHonorario`, `excluirHonorario`.
- **Obrigatórios:** cliente, processo (do cliente, não desativado), tipo (Fixo, Parcelado, Por etapa), valor, descrição. Contrato opcional (só os vigentes do cliente).
- **Ficha:** cobrado × recebido × a cobrar; contas geradas.

#### T27 / T28 – Contratos ✅

- **API:** `listarContrato`, `buscarContrato`, `registrarContrato`, `alterarContrato`, `encerrar`, `cancelarContrato`, `reabrirContrato`, `excluirContrato`; documentos (`listarDocumentosDoContrato` etc.).
- **Obrigatórios:** cliente, objeto, valor, início; fim opcional (não antes do início).
- **Ficha:** valor do contrato, honorários vinculados e disponível (`valorHonorarios`, `valorDisponivel`) como barra; badge "Vencido" com sugestão [Encerrar]; documentos.

#### T29 – Caixa ✅

- **Rota / HU:** `/financeiro/caixa` · HU25.
- **API:** `listarReceita`, `registrarReceita`, `alterarReceita`, `excluirReceita`, `buscarReceita`; o mesmo para despesas.
- **Conteúdo:** período no topo e saldo do período; receitas e despesas lado a lado (abas no celular); filtro de origem "Lançadas à mão" (`AVULSA`) | "De pagamentos" (`PAGAMENTO`).
- **Regra:** lançamento gerado por pagamento não é editável nem excluível (`lancamento-de-pagamento`): as ações não aparecem e a dica manda estornar na conta. Data não pode ser futura.

#### T30 – Relatórios ✅

- **Rota / HU:** `/financeiro/relatorios` · HU32.
- **API:** `fluxoDeCaixa$Json`/`$Csv`, `porCategoria$Json`/`$Csv`, `porCentroCusto$Json`/`$Csv`.
- **Conteúdo:** fluxo de caixa (colunas + linha de saldo, projetado tracejado), por categoria (barras horizontais), por centro de custo (tabela); "Ver como tabela" em todo gráfico; [Exportar CSV] com os mesmos filtros.
- **Regras:** período padrão no mês atual; fluxo limitado a 366 dias (por dia) ou 60 meses (por mês), com aviso antes.
- **Depende de:** biblioteca de gráficos (a escolher; ver a skill `dataviz` e [03](03-design-system.md)).

### 6.6 Notificações e perfil

#### T31 – Notificações ✅

| Item | Detalhe |
|---|---|
| Rota / HU | `/notificacoes` · HU34 |
| Permissão | Autenticado |
| API | `listarNotificacao` (`lida`), `contarNaoLidas`, `marcarComoLida`, `marcarTodasComoLidas`, `excluirNotificacao`, `buscarNotificacao` |
| Conteúdo | Filtro Não lidas / Todas; agrupadas por dia; ícone por tipo; tempo relativo; clicar abre o destino e marca como lida ([notificacoes-e-perfil §1](05-telas/notificacoes-e-perfil.md#os-6-tipos-e-o-destino-de-cada-um)) |
| Estados | "Você está em dia." com explicação; rodapé "Notificações lidas são apagadas depois de 90 dias." |
| Depende de | Sino da casca, detalhe da atividade (T19), ficha do processo (T15) |

#### T32 – Meu perfil ✅

| Item | Detalhe |
|---|---|
| Rota | `/perfil` |
| Permissão | Autenticado |
| API | `consultarPerfil` (nome, e-mail, `permissoes` efetivas, `proprietario`); `consultarEscritorio` (nome do escritório) |
| Conteúdo | Dados do usuário; "O que você pode fazer no Juridora" em linguagem natural, a partir de `perfil.permissoes`; preferências locais (tema, densidade de tabela, atalhos de uma letra); [Sair do Juridora] |
| Atenção | `GET /api/usuarios/{id}/permissoes` é **só do proprietário**; a tela usa `perfil.permissoes`, que já são as efetivas (especificação corrigida em 07/12/2026) |

### 6.7 Configurações

#### T33 – Escritório ✅

- **API:** `consultarEscritorio` (nome, plano, situação, limites; qualquer autenticado), `alterarEscritorio` (só o nome; `PROPRIETARIO`).
- **Conteúdo:** nome editável (só para o proprietário); uso de cada limite com barra `role="meter"` e texto ("Clientes: 42 de 50"); explicação do que continua liberado no limite. **Sem botão de upgrade.**

#### T34 – Usuários ✅

| Item | Detalhe |
|---|---|
| Rotas / HUs | `/configuracoes/usuarios`, `/configuracoes/usuarios/novo`, `/configuracoes/usuarios/:id`, `/configuracoes/usuarios/:id/editar` · HU08, HU10, HU30 |
| Permissão | Ver: `USUARIO_VISUALIZAR`; cadastrar: `USUARIO_CRIAR`; editar: `USUARIO_EDITAR`; trocar grupo: `USUARIO_GRUPO_TROCAR`; desativar e reativar: `USUARIO_DESATIVAR`; permissões individuais: `USUARIO_PERMISSOES_CONFIGURAR` (nunca as próprias) |
| API | `listarUsuario`, `buscarUsuario`, `cadastrarUsuario` (com `grupoId`), `alterarUsuario` (nome e e-mail), `trocarGrupo`, `desativarUsuario`, `reativarUsuario`, `consultarPermissoesIndividuais`, `definirPermissoesIndividuais`, `listarGrupo` |
| Conteúdo | Lista com nome, e-mail, grupo, situação; proprietário com selo e sem desativar/trocar grupo; novo usuário com senha inicial ([Gerar senha], [Copiar]) e resumo do que o grupo permite; aba Permissões com três estados por célula (do grupo, concedida, revogada) e coluna "efetivas" |
| Regras | Limite de 2 usuários ativos (faixa "desative um dos atuais"); trocar grupo mostra o que a pessoa ganha e perde, valendo no próximo login |

#### T35 – Grupos e permissões ✅

- **API:** `listarGrupo` (`USUARIO_CRIAR`, `USUARIO_GRUPO_TROCAR` ou `USUARIO_PERMISSOES_CONFIGURAR`), `detalhar`, `criarGrupo`, `renomearGrupo`, `definirPermissoes`, `excluirGrupo`, `listarPermissoes` (todos `USUARIO_PERMISSOES_CONFIGURAR`; quem não é o proprietário só dá ou tira o que tem).
- **Conteúdo:** lista de grupos (padrão e personalizados); matriz recursos × ações com nome acessível em cada checkbox; "Ver" marcado automaticamente ao marcar criar/editar/excluir; rodapé "N alterações não salvas · Afeta N usuários, a partir do próximo login"; grupo Proprietário somente leitura.
- **Atenção:** quem tem `USUARIO_CRIAR` ou `USUARIO_GRUPO_TROCAR` sem `USUARIO_PERMISSOES_CONFIGURAR` vê a lista, mas **não abre o detalhe** (403). A tela precisa mostrar a lista somente leitura nesse caso.

#### T36 – Equipes ✅

- **API:** `listarEquipe`, `buscarEquipe` (`ATIVIDADE_VISUALIZAR`); `criarEquipe` (`EQUIPE_CRIAR`); `alterarEquipe` (`EQUIPE_EDITAR`); `definirMembros` (`EQUIPE_MEMBROS_DEFINIR`); `excluirEquipe` (`EQUIPE_EXCLUIR`).
- **Conteúdo:** lista com nome, descrição e membros; edição com membros por autocomplete (só usuários ativos); cada botão segue a sua permissão (`EQUIPE_CRIAR`, `_EDITAR`, `_MEMBROS_DEFINIR`, `_EXCLUIR`); dica sobre a fila da equipe.

#### T37 – Categorias e centros de custo ✅

- **API:** `listarCategoria`, `criarCategoria`, `renomearCategoria`, `excluirCategoria`; `listarCentroCusto`, `criarCentroCusto`, `renomearCentroCusto`, `excluirCentroCusto`.
- **Conteúdo:** duas listas com criação e renomeação inline (Enter salva, Esc cancela); tipo da categoria (receita/despesa) só na criação; excluir categoria em uso sugere renomear.

#### T38 – Auditoria ✅

- **API:** `consultarAuditoria` (`entidade`, `entidadeId`, usuário, ação, período).
- **Conteúdo:** lista em linguagem natural ("**Rafael** editou o processo **0001234-91…**"); linha expansível com diff antes/depois só dos campos alterados; aberta já filtrada a partir do ⋮ das fichas ("Ver histórico de alterações").

#### T39 – Dados do escritório ✅

- **API:** `solicitarBackup`, `solicitarExportacao` (conjuntos + JSON/CSV), `listarPortabilidade`, `buscarPortabilidade`, `baixarPortabilidade` (todos `PROPRIETARIO`).
- **Conteúdo:** exportar (conjuntos e formato explicado pelo uso) e backup completo; pedidos recentes com status (Na fila, Gerando…, Pronto, Falhou, Expirado), tamanho e expiração (7 dias); atualização a cada 5 s enquanto houver pedido em andamento.
- **Regras:** 409 `portabilidade-em-andamento` desabilita os botões com explicação; 410 `arquivo-expirado` oferece [Pedir de novo].

### 6.8 Diálogos e painéis compartilhados

| # | Diálogo | Usado em | API | Regras principais |
|---|---|---|---|---|
| D01 | Confirmação destrutiva (`jd-confirmacao`) | Excluir em todas as áreas | — | Nomeia o objeto e a consequência; foco inicial em Cancelar; `role="alertdialog"` |
| D02 | Limite do plano | Novo cliente, processo, usuário, upload | `consultarEscritorio` | Explica o limite e as saídas reais (excluir cadastros sem uso, exportar) |
| D03 | Delegar atividade | T16, T17, T19 | `delegar`, `listarUsuario`, `listarEquipe` | Pessoa · equipe (fila) · equipe + membro; "Fulano será notificado." |
| D04 | Bloquear atividade | T16, T19 | `bloquear` + `comentar` | Motivo obrigatório na interface (a API não recebe motivo) |
| D05 | Parte do processo | T15 | `adicionarParte`, `alterarParte` | Polo, tipo PF/PJ, nome, documento opcional; `documento-da-parte-repetido` |
| D06 | Prazo processual | T15, T07 | `registrarPrazo`, `alterarPrazo` | Descrição e data final obrigatórias; responsável notificado |
| D07 | Audiência | T15, T07 | `agendar`, `alterarAudiencia` | Tipo e data/hora obrigatórios; local pode ser link |
| D08 | Registrar pagamento | T20–T23 | `registrarPagamentoNaContaReceber`/`Pagar` | Valor = saldo, data = hoje (não futura), forma de pagamento; bloqueia valor acima do saldo |
| D09 | Parcelar | T20, T22 | `parcelarReceber`/`Pagar` | Prévia ao vivo com a regra da API (centavos na 1ª parcela, vencimento mensal); botão "Criar N contas" |
| D10 | Estornar pagamento | T21, T23 | `estornarPagamentoDaContaReceber`/`Pagar` | Explica que a receita/despesa sai do caixa e a conta volta a ficar em aberto |
| D11 | Trocar grupo do usuário | T34 | `trocarGrupo` | Mostra o que a pessoa ganha e perde; vale no próximo login |
| D12 | Atalhos de teclado | Casca, Meu perfil | — | Abre com `?`, pelo menu da conta ou por [Ver atalhos] em Meu perfil; desligável em Preferências. Os botões "Novo…" mostram "Atalho: N" (`compartilhado/dica-de-atalho.ts`) ([06 §3](06-acessibilidade.md#3-atalhos-de-teclado-para-usuários-frequentes)) |
| D13 | Sair sem salvar | Formulários | — | "Descartar alterações?" com [Continuar editando] em foco |
| D14 | Nova categoria (atalho) | T24 | `criarCategoria` | Sem sair do formulário da conta |

Os avisos de sessão (renovar ou limite de 12 h) **já existem** como snack-bar em `Sessao` e não precisam de diálogo.

## 7. Ordem de construção

Segue o fluxo de ativação ([01 §3](01-estrategia-e-usuarios.md#3-jornada-principal-ativação)): cada etapa deixa o produto utilizável de ponta a ponta para mais uma persona.

| Etapa | Entrega | Telas e peças | Pronto quando |
|---|---|---|---|
| 0 ✅ | Acesso | T01, T02, T03, T04, T05; sessão com renovação | Helena cria a conta e vê o painel (PRs #8 e #9) |
| 1 ✅ | Fundação das listas | Menu lateral, `permissaoGuard`, `*jdSePode`, T06, `jd-estado`, `jd-badge`, `jd-confirmacao`, rótulos completos, interceptor de erros | Uma lista nova se monta só com peças prontas |
| 2 ✅ | Clientes | T08, T09, T10, T11 (sem aba Financeiro), D01, D02, máscaras | Tarefa T2 do roteiro de teste em < 90 s |
| 3 ✅ | Processos | T12, T13, T14, T15 (Resumo, Envolvidos, Movimentações), `jd-seletor-entidade`, `jd-linha-tempo`, D05 | Tarefa T3 em < 2 min |
| 4 ✅ | Atividades | T16, T17, T18, T19, D03, D04, rascunho | Tarefas T4 e T5 |
| 5 ✅ | Rotina | T15 (Prazos e audiências, Atividades), T07, D06, D07, sino, T31, busca global | Agenda e notificações em uso |
| 6 ✅ | Financeiro | T20 a T30, D08, D09, D10, D14, abas Financeiro de T11 e T15 | Tarefas T7 e T8 |
| 7 ✅ | Administração | T32 a T39, D11, auditoria nas fichas | Tarefa T9 |
| 8 ✅ | Documentos | `jd-upload` nas abas Documentos de T11, T15, T19 e T28 | HU33 |

**Situação (17/12/2026):** as etapas 1 a 8 estão construídas (PRs #13 a #55) e mergeadas na `main`; os PRs #56 a #72 trouxeram ajustes de permissões, layout e cores. Ficaram de fora `*jdSePode` e o interceptor de erros (➖ em [§4](#4-fundação-o-que-toda-tela-usa)), e `jd-estado`, `jd-badge`, `jd-linha-tempo` e `jd-seletor-entidade` continuam locais em cada tela. A coluna "Pronto quando" ainda **não foi medida**: depende do teste de usabilidade, e nenhuma tela foi aberta no navegador durante a construção.

As tarefas T1 a T10 são as do roteiro de teste em [08 §2](08-validacao-e-metricas.md#2-roteiro-do-teste-de-usabilidade-modelo). Cada tela só fecha com o checklist de [09 §4](09-implementacao-angular.md#4-definição-de-pronto-de-uma-tela-ux).

## 8. Lacunas e divergências que afetam telas

| Tela | Problema | Efeito | Encaminhamento |
|---|---|---|---|
| T07 Agenda | Não há consulta de prazos do escritório por período; o painel só conta os prazos | A agenda não lista prazos de todos os processos | Backend: `GET /api/agenda?de=&ate=` ([02 §5](02-arquitetura-da-informacao.md#5-lacunas-da-api-que-afetam-a-experiência)) |
| T01 Entrar | Sem recuperação nem redefinição de senha | Quem esquece a senha perde o acesso | Backend: recuperação por e-mail ou redefinição pelo proprietário |
| T16, T19 Atividades | `AtividadeResponse` traz só IDs de responsável, cliente e processo | A tela precisa cruzar com outras listas para mostrar nomes | Backend: resumo `{id, nome}`; até lá, cache de usuários na sessão |
| T32 Meu perfil | `GET /api/usuarios/{id}/permissoes` é só do proprietário | A especificação previa usá-lo para todos | Corrigida: a tela usa `perfil.permissoes` ([notificacoes-e-perfil §2](05-telas/notificacoes-e-perfil.md#2-meu-perfil)) |
| T35 Grupos | Lista com `USUARIO_CRIAR`, `USUARIO_GRUPO_TROCAR` ou `USUARIO_PERMISSOES_CONFIGURAR` (menu: `USUARIO_GRUPO_TROCAR` ou `USUARIO_PERMISSOES_CONFIGURAR`), detalhe com `USUARIO_PERMISSOES_CONFIGURAR` | Sem `USUARIO_PERMISSOES_CONFIGURAR`, quem abre um grupo leva 403 | Lista somente leitura (só os nomes) para quem não configura; quem configura só vê, na matriz, as permissões que tem |
| T12 Processos | `ProcessoResponse.clientes` traz só `{id, nome}`, sem a situação do cliente | A coluna Cliente(s) não marca o cliente desativado | Backend, se fizer falta: `situacao` no resumo |
| T09 Novo cliente | CEP → endereço depende de serviço externo (ViaCEP ou similar) | Nenhum endpoint do backend faz isso | Decidir o serviço e tratar falha sem bloquear o formulário |
| T30 Relatórios | Biblioteca de gráficos | — | Resolvida sem biblioteca: barras em HTML/CSS com `aria-hidden`, e a tabela abaixo delas é o que o leitor de tela usa (PR #34) |

## 9. Como manter este inventário

- **Ao abrir o PR de uma tela:** mudar a situação em [§3](#3-visão-geral-de-todas-as-telas), mover a ficha de [§6](#6-telas-a-criar) para [§5](#5-telas-criadas) com os arquivos, os testes e o número do PR, e registrar o que ficou pendente.
- **Ao criar uma rota que está como proposta:** tirar a marca **Proposta** e atualizar o mapa em [02 §1](02-arquitetura-da-informacao.md#1-mapa-do-site-e-rotas).
- **Quando o backend mudar** (`npm run api:atualizar && npm run api:gerar`): conferir os endpoints e as permissões das telas afetadas e a tabela de [§8](#8-lacunas-e-divergências-que-afetam-telas).
- **Quando uma tela divergir da especificação** por limite da API ou decisão de implementação: corrigir o arquivo em `05-telas/` no mesmo PR e citar a divergência aqui.
