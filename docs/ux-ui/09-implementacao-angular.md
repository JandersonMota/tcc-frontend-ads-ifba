# 09 – Implementação no Angular

Como os padrões de UX desta pasta viram código **sem reinventar** o que o Angular, o Material e o cliente gerado já oferecem.

## 1. Estrutura de pastas

Segue o mapa de módulos do `doc-mvp`, com pastas em português, minúsculas e sem acentos, como no backend:

```
src/app/
├── api/                  ← GERADO (npm run api:gerar). Não editar.
├── nucleo/               ← singleton: sessão, interceptors, guards, layout, tratamento de erros
│   ├── sessao/           token, renovação, aviso de expiração, guard; depois perfil e permissões
│   ├── http/             interceptors: autenticação, erros (Problem Details)
│   ├── guardas/          permissaoGuard, alteracoesNaoSalvasGuard
│   └── layout/           casca (cabeçalho, menu, trilha, busca global, sino)
├── compartilhado/        ← reutilizável, sem regra de negócio
│   ├── componentes/      jd-badge, jd-estado, jd-linha-tempo, jd-confirmacao, jd-upload
│   ├── formatos/         pipes: documento (CPF/CNPJ), cnj, telefone, data-relativa; máscaras
│   ├── rotulos.ts        enum da API → rótulo (07 §3) e família de cor (03 §5)
│   └── erros.ts          catálogo código → mensagem (07 §4)
├── autenticacao/   painel/   clientes/   processos/   atividades/
├── financeiro/     notificacoes/   usuarios/   permissoes/   configuracoes/
```

Cada área carrega sob demanda (`loadChildren`) e tem as rotas definidas em [02 §1](02-arquitetura-da-informacao.md#1-mapa-do-site-e-rotas).

## 2. Mapeamento padrão → mecanismo

| Padrão de UX | Mecanismo Angular |
|---|---|
| Itens do menu e botões por permissão ([04 §8](04-padroes-de-interacao.md#8-permissões-na-interface)) | `SessaoService.permissoes` (signal) + diretiva estrutural `*jdSePode="'CLIENTE_CRIAR'"`; `permissaoGuard('CLIENTE_VISUALIZAR')` nas rotas, que redireciona para a página "sem acesso" |
| Token e 401 ([04 §7](04-padroes-de-interacao.md#7-sessão-e-autenticação)) | `autenticacaoInterceptor` (`HttpInterceptorFn`) injeta o `Authorization: Bearer`; num 401 fora de `/api/autenticacao/`, chama `Sessao.expirar()`, que vai para `/entrar?voltar=` |
| Renovação e aviso de expiração | `Sessao` (`nucleo/sessao/sessao.ts`): `setTimeout` 2 min antes de `expiraEm`; renova se houve `pointerdown`/`keydown` desde a última renovação, senão abre `MatSnackBar` com [Continuar conectado]; uma renovação por vez (promessa compartilhada). Iniciada no `provideAppInitializer` para retomar a sessão ao recarregar |
| Rascunho | Diretiva `jdRascunho` no `<form>`: `valueChanges` + `debounceTime(2000)` → `sessionStorage` com a chave `usuario:rota`; limpa no sucesso |
| Sair com alterações ([04 §2](04-padroes-de-interacao.md#2-formulários)) | `CanDeactivateFn` que checa `form.dirty` |
| Erros da API ([04 §6](04-padroes-de-interacao.md#6-erros)) | Interceptor converte o `HttpErrorResponse` em `Problema { codigo, status, detail, campos }`; um helper `aplicarErrosNoFormulario(form, problema)` põe `campos` em `setErrors({ servidor: mensagem })` |
| Filtros na URL ([02 §4](02-arquitetura-da-informacao.md#4-busca-e-filtros)) | `withComponentInputBinding()` + `queryParams`; a lista é derivada da URL (fonte única de verdade) |
| Listas paginadas | `mat-table` + `mat-paginator` + `mat-sort` ligados a `page`, `size` e `sort` da API (`PagedModel`, `page.totalElements`) |
| Título da página | `TitleStrategy` própria: `title` da rota + `· Juridora` |
| Locale | Já configurado: `LOCALE_ID 'pt-BR'`, `DEFAULT_CURRENCY_CODE 'BRL'` |
| Tema e tokens ([03](03-design-system.md)) | `mat.theme()` (Material 3) em `styles.scss` com a paleta própria + variáveis `--jd-*`; o tema escuro por `color-scheme` |
| Animações | `provideAnimationsAsync()`; o `prefers-reduced-motion` é respeitado pelo Material e pelos estilos próprios |
| Notificações | `interval(60_000)` + `fromEvent(document, 'visibilitychange')` → `GET /notificacoes/contagem` |
| Chamadas à API | Sempre pelo cliente gerado: `api.invoke(listarCliente, { busca, situacao, page, size })`. Nunca `HttpClient` direto com URL escrita à mão: a geração garante o contrato com o backend |

## 3. Componentes compartilhados (contratos)

| Componente | Entradas | Comportamento |
|---|---|---|
| `jd-badge` | `entidade`, `valor` (enum da API), `vencido?` | Busca rótulo, família e ícone em `rotulos.ts`; nenhuma tela escolhe cor à mão |
| `jd-estado` | `tipo: 'vazio' \| 'sem-resultados' \| 'erro' \| 'sem-permissao' \| 'nao-encontrado'`, `titulo`, `texto`, ação opcional | Os 5 estados de [04 §3](04-padroes-de-interacao.md#3-listas) com o mesmo visual |
| `jd-confirmacao` | `titulo`, `consequencia`, `rotuloConfirmar`, `destrutivo`, `alternativa?` | Diálogo de [04 §4](04-padroes-de-interacao.md#4-ações-destrutivas-e-reversão), com foco inicial em Cancelar |
| `jd-linha-tempo` | Itens `{ data, titulo, meta }` | `<ol>` com `<time>` |
| `jd-upload` | `vinculo`, `vinculoId` | Tipos e tamanho ([04 §11](04-padroes-de-interacao.md#11-upload-de-documentos)), progresso por arquivo, alternativa ao arrastar |
| `jd-seletor-entidade` | `tipo: 'cliente' \| 'processo' \| 'usuario'`, `somenteAtivos` | Autocomplete com busca na API, `debounceTime(300)`, mostrando nome + identificador |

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

- **Componentes (Vitest):** os estados de `jd-estado`; `jd-badge` para todos os valores de enum (um teste por tabela de [03 §5](03-design-system.md#5-badges-de-status-mapa-completo), garantindo que nenhum status novo da API fique sem rótulo); a conversão de Problem Details em erros de formulário.
- **Contrato:** depois de `npm run api:atualizar && npm run api:gerar`, o `tsc` acusa campos que mudaram. Um enum novo na API quebra o teste de `rotulos.ts` de propósito, para que o rótulo seja escrito antes de ir para a tela.
