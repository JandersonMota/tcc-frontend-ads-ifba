# 02 – Arquitetura da informação

A arquitetura segue o **modelo mental do escritório**: cliente → processo → trabalho → dinheiro. As tabelas do banco não são o critério. Ela tem quatro sistemas: organização, rotulagem, navegação e busca.

## 1. Mapa do site e rotas

Estrutura larga e rasa: no máximo 3 níveis (seção → lista → detalhe). Cada nível é escaneável (Krug; amplitude > profundidade).

```
Público (sem login)
├── /entrar                               Login
└── /criar-conta                          Cadastro do escritório (HU05)

Área autenticada (layout com cabeçalho + menu lateral)
├── /painel                               Painel                      DASHBOARD_VISUALIZAR
├── /sem-acesso                           Página "sem acesso" (aberta pelo guard de permissão)
├── /clientes                             Lista de clientes           CLIENTE_VISUALIZAR
│   ├── /clientes/novo                    Novo cliente                CLIENTE_CRIAR
│   └── /clientes/:id                     Ficha do cliente (abas)
│       ├── Dados · Processos · Financeiro* · Documentos
│       └── /clientes/:id/editar                                      CLIENTE_EDITAR
├── /processos                            Lista de processos          PROCESSO_VISUALIZAR
│   ├── /processos/novo                                               PROCESSO_CRIAR
│   └── /processos/:id                    Ficha do processo (abas)
│       ├── /processos/:id/editar                                     PROCESSO_EDITAR
│       └── Resumo · Envolvidos · Movimentações · Prazos e audiências · Atividades · Financeiro* · Documentos
├── /atividades                           Minhas atividades (padrão)  ATIVIDADE_VISUALIZAR
│   ├── /atividades?visao=fila            Fila das minhas equipes (aba só aparece com atividades na fila)
│   ├── /atividades?visao=todas           Todas, em quadro por status
│   ├── /atividades/nova                                              ATIVIDADE_CRIAR
│   └── /atividades/:id                   Detalhe (dados, comentários, histórico, documentos)
│       └── /atividades/:id/editar                                    ATIVIDADE_EDITAR
├── /agenda                               Prazos e audiências de todos os processos (a partir do painel)
├── /financeiro                                                       FINANCEIRO_VISUALIZAR
│   ├── /financeiro/a-receber             Contas a receber (+ parcelamentos); /nova, /:id, /:id/editar
│   ├── /financeiro/a-pagar               Contas a pagar (+ parcelamentos); /nova, /:id, /:id/editar
│   ├── /financeiro/honorarios            /novo, /:id, /:id/editar
│   ├── /financeiro/contratos             /novo, /:id, /:id/editar
│   ├── /financeiro/caixa                 Receitas e despesas (lançamentos)
│   └── /financeiro/relatorios            Fluxo de caixa, por categoria, por centro de custo
├── /notificacoes                         Central de notificações     (todos)
├── /perfil                               Meu perfil e minhas permissões (todos)
└── /configuracoes
    ├── /configuracoes/escritorio         Nome, plano e uso dos limites     PROPRIETARIO (editar)
    ├── /configuracoes/usuarios           /novo, /:id, /:id/editar          USUARIO_VISUALIZAR
    ├── /configuracoes/grupos             Grupos e permissões               USUARIO_GRUPO_TROCAR ou USUARIO_PERMISSOES_CONFIGURAR
    ├── /configuracoes/equipes                                              ATIVIDADE_VISUALIZAR / EQUIPE_CRIAR, _EDITAR, _MEMBROS_DEFINIR, _EXCLUIR
    ├── /configuracoes/financeiro         Categorias e centros de custo     FINANCEIRO_VISUALIZAR
    ├── /configuracoes/auditoria                                            AUDITORIA_VISUALIZAR
    └── /configuracoes/dados              Backup e exportação (HU35)        PROPRIETARIO

* aba visível só com FINANCEIRO_VISUALIZAR
```

**Decisões:**

- **A lista é a porta de entrada de cada seção.** Não há tela-hub com cartões "Cadastrar / Pesquisar", porque ela acrescenta um clique incerto (Krug: o problema não é o número de cliques, é a dúvida em cada um). "Novo …" é o botão primário da lista.
- **Ficha com abas** para cliente e processo. É o princípio "Contexto sempre visível" do guia de interface: tudo o que está vinculado ao processo fica a uma aba de distância, sem voltar ao menu (Shneiderman, regra 8: reduzir a memória de curto prazo).
- **Agenda** junta prazos e audiências de todos os processos (os dados de `GET /api/painel` → `agenda`). Ela responde à pergunta real "o que vence esta semana?", que nenhuma tela por processo responde.
- **Financeiro tem subnavegação local** (abas no topo da seção), porque são 6 listas irmãs. Categorias e centros de custo ficam em Configurações, já que são cadastro de apoio, configurados uma vez e usados sempre (divulgação progressiva).

## 2. Navegação

| Tipo | Elemento | Regra |
|---|---|---|
| **Global** | Menu lateral: Painel, Clientes, Processos, Atividades, Financeiro; separador; Configurações | Itens aparecem **conforme as permissões do token** (`permissoes` em `GET /api/perfil`). Item sem permissão não aparece (não fica desabilitado sem explicação) |
| **Utilitária** | Cabeçalho: nome do escritório · busca global · sino de notificações com contador · menu do usuário (nome visível, "Meu perfil", "Sair") | O menu do usuário abre **por clique e por teclado**, nunca só por hover |
| **Local** | Abas na ficha (cliente, processo, atividade) e no Financeiro | A aba ativa fica na URL (`?aba=prazos`), para poder compartilhar o link e usar o botão voltar |
| **Contextual** | Links cruzados: cliente na lista de processos → ficha do cliente; processo na atividade → ficha do processo; conta → honorário → contrato | Todo ID que a API devolve (`clienteId`, `processoId`, `honorarioId`) vira link com o **nome**, nunca o UUID |
| **Trilha** | Breadcrumb em telas de 2º e 3º nível: `Processos › 0001234-91.2026.8.05.0001 › Editar` | Responde "onde estou?" no teste do porta-malas (Krug) |

**Computador (≥ 600 px):** o menu lateral fica sempre aberto e `Esc` não o fecha, porque não há botão para reabri-lo.

**Celular (< 600 px):** o menu lateral vira gaveta (`mat-sidenav` em modo `over`) aberta por um botão com rótulo "Menu". Painel, Atividades e Agenda vão para uma **barra inferior**, porque são as consultas rápidas do fórum (guia de interface §7; Lei de Fitts: polegar).

## 3. Rotulagem

Um conceito, um nome, em todas as telas e na documentação (linguagem ubíqua do DDD do backend aplicada à interface).

| Use | Não use | Por quê |
|---|---|---|
| Clientes, Processos, Atividades | Cliente (singular no menu), Diligência, Serviço, Tarefa | Seções no plural; "Atividade" é o termo do domínio (HU18) |
| Desativar / Reativar | Inativar, Arquivar, Bloquear (para cliente) | Mesma ação no backend (`/desativar`, `/reativar`) |
| Excluir | Deletar, Apagar, Remover (exceto "Remover parte" e "Remover membro", que desfazem vínculos) | Excluir = de vez; remover = tirar da lista |
| Contas a receber / Contas a pagar | Recebíveis, Débitos | Vocabulário de escritório |
| Receitas e despesas (seção "Caixa") | Lançamentos | "Lançamento" é termo técnico da API (`LancamentoResponse`) |
| Painel | Dashboard, Início | Português; "Início" é ambíguo |
| Número CNJ | Número do processo, nº único | Termo do formato oficial (Res. CNJ 65/2008) |

Os rótulos de todos os valores que a API devolve (ex.: `A_FAZER` → "A fazer") estão em [07 – Conteúdo e microcopy](07-conteudo-e-microcopy.md) §3.

## 4. Busca e filtros

A busca foi desenhada a partir das **perguntas do usuário**, usando os filtros que a API já oferece:

| Pergunta | Tela | Filtros da API usados |
|---|---|---|
| "Cadê o processo do João?" | Busca global (cabeçalho) | `GET /api/clientes?busca=` (nome ou documento) e `GET /api/processos?busca=` (número CNJ, classe, assunto ou nome do cliente) em paralelo, com resultados agrupados por tipo. O cliente encontrado leva à aba **Processos** da ficha (`GET /api/clientes/{id}/processos`) |
| "Quais processos são do cliente X?" | Ficha do cliente › Processos | `GET /api/clientes/{id}/processos` |
| "Quais processos estão suspensos?" | Processos | `status` |
| "O que eu tenho para fazer?" | Atividades (visão padrão) | `responsavel=eu`, `status` pendentes (padrão da API) |
| "O que a equipe trabalhista tem na fila?" | Atividades | `equipe` |
| "O que está atrasado de receber este mês?" | A receber | `status=ATRASADA`, `vencimentoDe/Ate` |
| "Quanto o cliente X me deve?" | Ficha do cliente › Financeiro | `clienteId` em contas a receber |
| "Quem alterou este processo?" | Auditoria (e histórico da atividade) | `entidade`, `entidadeId`, `usuario`, `de/ate` |

**Regras:**

- **Filtros persistem na URL** (`?status=ATRASADA&vencimentoAte=2026-12-31`). Voltar da ficha mantém a lista como estava (Nielsen 3, controle e liberdade).
- **Filtros ativos aparecem como chips removíveis** acima da tabela, junto com "Limpar filtros" e a **contagem total** (`page.totalElements`).
- **A busca dispara 300 ms depois de parar de digitar.** É tolerante a pontuação: CPF, CNPJ e número CNJ funcionam com ou sem máscara (Lei de Postel).
- **"Sem resultados" ajuda a sair dele:** repete o termo, oferece "Limpar filtros" e, se houver permissão, "Cadastrar cliente 'João'" já com o nome preenchido.
- **Ordenação** pelo cabeçalho da coluna (parâmetro `sort` da API). A ordem padrão é a da API. Só as colunas que a API aceita em `sort` são ordenáveis; as demais não mostram a seta. Por exemplo, processos aceitam `numeroCnj`, `tribunal`, `status`, `dataDistribuicao` e `cadastradoEm`, e atividades aceitam `titulo`, `prazo` e `criadaEm`.

## 5. Lacunas da API que afetam a experiência

São recomendações ao backend. A interface funciona sem elas, mas pior.

**Já resolvidas no backend** (e removidas desta tabela): renovação deslizante da sessão (ADR-018, ver [04 §7](04-padroes-de-interacao.md#7-sessão-e-autenticação)); clientes na lista de processos (`ProcessoResponse.clientes`, `[{id, nome}]`); busca de processos pelo nome do cliente.

| Lacuna | Efeito na interface | Contorno no MVP | Recomendação |
|---|---|---|---|
| `AtividadeResponse` traz só `responsavelId`, `clienteId` e `processoId` | Para mostrar nomes, a tela precisa de dados de outras listas | Carregar usuários ativos uma vez (`GET /api/usuarios`) e manter em cache na sessão; buscar título do processo só no detalhe | Resumo `{id, nome}` nos vínculos |
| Sem consulta de prazos e audiências do escritório por período (o painel só conta os prazos) | A agenda não lista os prazos de todos os processos, nem tem visão de mês ou calendário | Agenda com as audiências dos próximos 7 dias e a contagem de prazos ([painel](05-telas/painel.md)) | `GET /api/agenda?de=&ate=` |
| Sem recuperação nem redefinição de senha | Quem esquece a senha perde o acesso | A tela de login não mostra "Esqueci minha senha" ([autenticação](05-telas/autenticacao.md)) | Recuperação por e-mail ou, no mínimo, redefinição pelo proprietário |
