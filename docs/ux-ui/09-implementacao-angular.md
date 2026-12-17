# 09 – Implementação no Angular

Como os padrões de UX desta pasta viram código **sem reinventar** o que o Angular, o Material e o cliente gerado já oferecem. Este documento descreve o que **está construído** na `main`; onde a implementação se afastou do plano original, a linha diz o que foi feito e por quê (o detalhamento de cada peça está em [10 §4](10-inventario-de-telas.md#4-fundação-o-que-toda-tela-usa)).

## 1. Estrutura de pastas

Pastas em português, minúsculas e sem acentos, como no backend. Cada área guarda as suas telas; o que serve a várias áreas fica em `compartilhado/`:

```
src/app/
├── api/                  ← GERADO (npm run api:gerar). Não editar.
├── app.config.ts         providers: rotas, HttpClient + interceptor, TitleStrategy, locale pt-BR/BRL
├── app.routes.ts         todas as rotas (loadComponent, guards, canDeactivate)
├── nucleo/               ← singleton: sessão, HTTP e casca
│   ├── sessao/           sessao.ts (token, renovação, perfil, pode()), autenticado.guard, permissao.guard
│   ├── http/             autenticacao.interceptor (Bearer e 401), problema.ts (lerProblema, Problem Details)
│   └── layout/           casca (cabeçalho, menu lateral, sino), busca-global, atalhos, preferencias
│                         (tema, tabelas, atalhos), titulo (TitleStrategy), sem-acesso, nao-encontrada
├── compartilhado/        ← reutilizável, sem regra de negócio
│   ├── documentos/       anexar, listar, baixar e excluir documentos (fichas de cliente, processo,
│   │                     atividade e contrato)
│   ├── rotulos.ts        enum da API → rótulo (07 §3), família de cor e ícone (03 §5)
│   ├── formatos.ts       CPF/CNPJ, CNJ, telefone, moeda, data relativa; pipes documento e telefone
│   ├── validadores.ts    CPF, CNPJ (inclusive alfanumérico), telefone, CEP
│   ├── erros-de-formulario.ts   campos do Problem Details → erro no campo
│   ├── confirmacao.ts    confirmar(): diálogo de ação destrutiva
│   ├── rascunho.ts       rascunho(): texto longo no sessionStorage
│   ├── permissoes.ts     catálogo de permissões em linguagem natural, por área
│   ├── limite-do-plano.ts, paginador.ts, dica-de-atalho.ts
├── autenticacao/   painel/   agenda/   clientes/   processos/   atividades/
├── financeiro/     notificacoes/   perfil/   configuracoes/ (escritorio, usuarios, grupos,
│                                             equipes, financeiro, auditoria, dados)
```

Cada tela carrega sob demanda (`loadComponent` em `app.routes.ts`); as rotas estão no mapa de [02 §1](02-arquitetura-da-informacao.md#1-mapa-do-site-e-rotas).

## 2. Mapeamento padrão → mecanismo

| Padrão de UX | Mecanismo Angular |
|---|---|
| Itens do menu e botões por permissão ([04 §8](04-padroes-de-interacao.md#8-permissões-na-interface)) | `Sessao.pode('CLIENTE_CRIAR')` nos templates (`@if`), sobre as permissões de `GET /api/perfil`; o menu da casca filtra as seções pela mesma regra. Nas rotas, `permissaoGuard` (`canActivateChild`) confere a permissão de **ver** a seção por uma tabela de prefixos e leva a `/sem-acesso`. A diretiva `*jdSePode` do plano não foi feita: o `@if` já cumpre o papel |
| Token e 401 ([04 §7](04-padroes-de-interacao.md#7-sessão-e-autenticação)) | `autenticacaoInterceptor` (`HttpInterceptorFn`) injeta o `Authorization: Bearer`; num 401 fora de `/api/autenticacao/`, chama `Sessao.expirar()`, que vai para `/entrar?voltar=` |
| Renovação e aviso de expiração | `Sessao` (`nucleo/sessao/sessao.ts`): `setTimeout` 2 min antes de `expiraEm`; renova se houve `pointerdown`/`keydown` desde a última renovação, senão abre `MatSnackBar` com [Continuar conectado]; uma renovação por vez (promessa compartilhada). Iniciada no `provideAppInitializer` para retomar a sessão ao recarregar |
| Rascunho | Função `rascunho(controle, nome)` (`compartilhado/rascunho.ts`), no lugar da diretiva `jdRascunho`: `valueChanges` + `debounceTime(2000)` → `sessionStorage` com a chave usuário + rota + nome; limpa no sucesso e ao sair da sessão |
| Sair com alterações ([04 §2](04-padroes-de-interacao.md#2-formulários)) | `canDeactivate` na rota chamando `podeSair()` da tela, que só pergunta (`confirmar()`) se o formulário estiver alterado |
| Erros da API ([04 §6](04-padroes-de-interacao.md#6-erros)) | Cada tela trata o próprio erro: `lerProblema()` (`nucleo/http/problema.ts`) converte o `HttpErrorResponse` em `{ codigo, status, detail, campos }` e `aplicarErrosNoFormulario(form, problema)` põe `campos` em `setErrors({ servidor: mensagem })`. Não há interceptor global de erros: ele duplicaria as mensagens que cada tela já mostra |
| Filtros na URL ([02 §4](02-arquitetura-da-informacao.md#4-busca-e-filtros)) | `withComponentInputBinding()` + `queryParams`; a lista é derivada da URL (fonte única de verdade) |
| Listas paginadas | `mat-table` + `mat-paginator` + `mat-sort` ligados a `page`, `size` e `sort` da API (`PagedModel`, `page.totalElements`); o paginador em português (`compartilhado/paginador.ts`) fica nos `providers` de cada lista |
| Título da página | `TituloDaPagina` (`nucleo/layout/titulo.ts`), `TitleStrategy` própria: `title` da rota + `· Juridora`; nas fichas, com o nome do registro |
| Locale | `LOCALE_ID 'pt-BR'`, `DEFAULT_CURRENCY_CODE 'BRL'` no `app.config.ts` |
| Tema e tokens ([03](03-design-system.md)) | `mat.theme()` (Material 3) em `styles.scss` com a paleta própria + variáveis `--jd-*` em `light-dark()`; claro, escuro ou automático pela classe do `<html>`, escolhido em Meu perfil (`Preferencias`) |
| Animações | As do Material; o `prefers-reduced-motion` é respeitado pelo Material e pelos estilos próprios |
| Notificações | Na casca: `interval(60_000)` com a aba visível + `fromEvent(document, 'visibilitychange')` + cada navegação → `GET /notificacoes/contagem` |
| Atalhos de teclado ([06 §3](06-acessibilidade.md#3-atalhos-de-teclado-para-usuários-frequentes)) | Na casca: `/` (busca), `g` + letra (ir para a seção), `n` (novo), `?` (lista de atalhos); desligáveis em Meu perfil (`Preferencias`) |
| Chamadas à API | Sempre pelo cliente gerado: `api.invoke(listarCliente, { busca, situacao, page, size })`. Nunca `HttpClient` direto com URL escrita à mão: a geração garante o contrato com o backend |

## 3. Componentes compartilhados (contratos)

O plano previa um componente para cada peça abaixo. Na construção, só a confirmação e os documentos viraram peça comum; as demais ficaram **locais em cada tela**, com o mesmo visual e as mesmas fontes de dados (situação em [10 §4](10-inventario-de-telas.md#4-fundação-o-que-toda-tela-usa)).

| Peça | Como está | Comportamento |
|---|---|---|
| `jd-badge` | Local em cada lista, a partir de `rotulos.ts` | Rótulo, família e ícone vêm de `rotulos.ts`; nenhuma tela escolhe cor à mão |
| `jd-estado` | Local, com a classe `.estado` | Os 5 estados de [04 §3](04-padroes-de-interacao.md#3-listas) com o mesmo visual |
| `jd-confirmacao` | `confirmar(dialog, { titulo, consequencia, rotuloConfirmar, alternativa? })` em `compartilhado/confirmacao.ts` | Diálogo de [04 §4](04-padroes-de-interacao.md#4-ações-destrutivas-e-reversão), com foco inicial em Cancelar e `role="alertdialog"`; devolve `'confirmar' \| 'alternativa' \| undefined` |
| `jd-linha-tempo` | Local (movimentações, histórico da atividade; a auditoria usa `<details>` com diff) | `<ol>` com `<time>` |
| `jd-upload` | `compartilhado/documentos/` | Tipos e tamanho ([04 §11](04-padroes-de-interacao.md#11-upload-de-documentos)); listar, anexar, baixar e excluir |
| `jd-seletor-entidade` | Autocompletes locais (Nova atividade, Novo processo, formulários do financeiro) | Busca na API mostrando nome + identificador |

## 4. Definição de pronto de uma tela (UX)

Uma tela só está pronta quando:

- [ ] Os campos obrigatórios são os mesmos `required` da API, e os opcionais estão marcados "(opcional)"
- [ ] Os estados vazio, carregando, erro, sem resultados e sem permissão estão implementados ([04 §3](04-padroes-de-interacao.md#3-listas))
- [ ] Ações sem permissão não aparecem; a rota tem guard
- [ ] Transições de status inválidas não aparecem ([04 §5](04-padroes-de-interacao.md#5-transições-de-status))
- [ ] Os erros conhecidos da área estão no catálogo, com mensagem e saída ([07 §4](07-conteudo-e-microcopy.md#4-catálogo-de-mensagens-de-erro))
- [ ] Exclusão com confirmação nomeando o objeto; ações reversíveis com [Desfazer]
- [ ] Formulário longo com rascunho; sair sem salvar pede confirmação
- [ ] Funciona só com teclado; foco visível; `axe` sem violações sérias ([06](06-acessibilidade.md))
- [ ] Funciona em 320 px e com zoom de 200%
- [ ] Título da página, trilha e texto revisados conforme a voz ([07 §1](07-conteudo-e-microcopy.md#1-voz-e-tom))
- [ ] A tarefa principal da tela passou por pelo menos 1 rodada de teste com usuário ([08](08-validacao-e-metricas.md)) ou está registrada como pendente

## 5. Testes

- **Unitários (Vitest, `ng test`):** cada tela e peça do núcleo tem o seu `*.spec.ts` ao lado (49 arquivos, cerca de 220 testes): estados das listas, permissões escondendo ações, conversão de Problem Details em erros de formulário, validadores, formatos, sessão, guards, atalhos, rascunho. O CI roda `ng test --watch=false` a cada push e PR, depois do Prettier e do `ng build`.
- **Contrato:** depois de `npm run api:atualizar && npm run api:gerar`, o `tsc` acusa campos que mudaram, e o CI falha se `src/app/api/` não bater com `openapi/juridora-api.json`.
- **Pendente:** o teste que falha quando a API traz um valor de enum sem rótulo em `rotulos.ts` (planejado para o `jd-badge`) ainda não existe; também não há teste de ponta a ponta no navegador nem verificação automática com `axe`.
