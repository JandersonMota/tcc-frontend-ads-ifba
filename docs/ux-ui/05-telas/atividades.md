# Atividades (HU18 a HU21, HU28, HU29)

**Personas:** Lucas ("Me diga o que é para hoje"), Rafael (cria e delega), Helena ("Quero saber se foi feito"). Inspiração declarada no `doc-mvp`: gestão de trabalho no estilo Jira Service Management.

## 1. Três visões da mesma lista

Uma única rota `/atividades`, com seletor de visão na URL. As três usam `GET /api/atividades`, que por padrão traz só as pendentes, ordenadas por prazo e depois por prioridade.

| Visão | Filtro da API | Para quem | Formato |
|---|---|---|---|
| **Minhas** (padrão) | `responsavel=eu` | Todos | Lista agrupada por prazo |
| **Fila das minhas equipes** | `responsavel=nenhum&equipe=minhas` | Membros de equipe | Lista com [Assumir] |
| **Todas** | Sem `responsavel`; filtros de responsável, equipe, status, prioridade, cliente e processo | Helena, Rafael, Carla | **Quadro** (padrão) ou tabela |

A visão "Fila" só aparece se o usuário for membro de alguma equipe. Ela mostra um contador ("Fila das minhas equipes (4)") porque é trabalho esperando dono.

## 2. Minhas atividades

```
Atividades                                             [+ Nova atividade]
[ Minhas 12 ] [ Fila das minhas equipes 4 ] [ Todas ]

ATRASADAS (2)
 ● Alta   Petição inicial — Ana Souza          venceu ontem     [Iniciar]
 ● Média  Juntar procuração — 0001234-91…      venceu há 3 dias [Concluir]
HOJE
 ● Alta   Protocolar contestação               hoje             [Concluir]
ESTA SEMANA
 …
SEM PRAZO
 …
```

- **Agrupamento por urgência** (Atrasadas · Hoje · Esta semana · Depois · Sem prazo). É o modelo mental do Lucas, que pensa em "quando", não em "status".
- **A ação de status mais provável fica na própria linha** ([Iniciar] para "A fazer", [Concluir] para "Em andamento", [Retomar] para "Refazer"). O ciclo mais comum leva um clique, sem abrir a atividade (Fitts; Shneiderman, regra 7).
- **Concluir aplica atualização otimista** e mostra o snack-bar "Atividade concluída. [Reabrir]".
- **O prazo é mostrado em formato relativo,** e a data absoluta fica no `title` e no texto acessível.
- **Vazio:** "Nada pendente para você. 🎉", que reforça a sensação de "fiz tudo". É a recompensa do eu (Eyal), legítima porque reflete a realidade. Junto vem o link "Ver a fila das minhas equipes", se houver.

## 3. Quadro (visão "Todas")

```
A FAZER (5)      EM ANDAMENTO (3)   REFAZER (1)      BLOQUEADA (1)     CONCLUÍDA (recentes)
┌────────────┐   ┌────────────┐    ┌────────────┐   ┌────────────┐    ┌────────────┐
│Petição     │   │Contestação │    │Recurso     │   │Cálculo     │    │Procuração  │
│▲ Alta      │   │= Média     │    │▲ Alta      │   │⛔ Bloqueada │    │✓           │
│👤 Lucas    │   │👤 Rafael   │    │👤 Helena   │   │👤 Lucas    │    │👤 Lucas    │
│📅 22/12    │   │📅 25/12    │    │📅 ontem ⚠  │   │            │    │            │
│        ⋮   │   │        ⋮   │    │        ⋮   │   │        ⋮   │    │            │
└────────────┘   └────────────┘    └────────────┘   └────────────┘    └────────────┘
```

- **Colunas = status da API.** "Cancelada" não vira coluna: fica no filtro de status, porque é estado final e só poluiria o quadro.
- **Arrastar só solta em colunas válidas.** Ao começar a arrastar "A fazer", só "Em andamento" e "Bloqueada" ficam destacadas e as outras ficam esmaecidas com o cursor `not-allowed`. Isso torna o 422 `transicao-de-status-invalida` impossível (Norman: restrições). Arrastar de "Bloqueada" só permite voltar ao `statusAnterior`.
- **Alternativa sem arrastar** (WCAG 2.5.7): o menu ⋮ de cada cartão lista as mesmas transições ("Mover para Em andamento"). Pelo teclado, Enter abre o cartão e o menu de ações fica acessível por Tab.
- **Cartão:** título (2 linhas), prioridade (ícone + texto), responsável (avatar com iniciais + nome) e prazo (relativo, com ⚠ se atrasado). Cliente e processo aparecem só no detalhe, porque o cartão precisa ser escaneável.
- **Filtros acima do quadro:** responsável, equipe, prioridade e processo, guardados na URL.
- **Celular:** o quadro vira **abas por status** com lista vertical. Cinco colunas não cabem, e rolagem horizontal com arrasto é ruim no toque.

## 4. Nova / editar atividade

**API:** `POST /api/atividades`. **Só `titulo` é obrigatório.** Opcionais: descrição (até 5.000), prazo, prioridade (padrão Média), tipo (texto livre), cliente (ativo) e processo (não desativado). **Quem cria vira o responsável.**

```
Nova atividade
Título
[Protocolar contestação                        ]
Prazo (opcional)        Prioridade
[09/12/2026 📅]         ( Baixa ) (●Média) ( Alta )
Processo (opcional)     [🔍 0001234-91…        ]   ← o cliente é sugerido a partir do processo
Cliente (opcional)      [Ana Souza          ×]
Descrição (opcional)
[                                                ]
[                                                ]  rascunho salvo ✓
Responsável: você.  Delegar depois de criar ▸

                    [Cancelar]  [Criar atividade]
```

- **A prioridade é um toggle de 3 opções visíveis,** e não um select. Três escolhas visíveis custam menos que um menu (Hick).
- **Ao escolher o processo, o cliente é sugerido** se o processo tiver um só cliente (Lei de Tesler).
- **"Responsável: você" é dito explicitamente,** porque a API atribui a quem cria. Sem esse aviso, a pessoa espera escolher o responsável e não encontra o campo (golfo de execução). Com `ATIVIDADE_DELEGAR`, o botão vira **[Criar e delegar…]**, que abre o diálogo de delegação logo em seguida.
- **Rascunho automático** na descrição ([04 §7](../04-padroes-de-interacao.md#7-sessão-e-autenticação)), com indicador discreto "rascunho salvo ✓".

## 5. Delegar (HU19, HU28)

**API:** `POST /api/atividades/{id}/delegar` com `responsavelId` e/ou `equipeId`.

```
Delegar "Protocolar contestação"
Para
(●) Uma pessoa      [🔍 Lucas Andrade (Estagiário)    ]
( ) Uma equipe      [Trabalhista ▾]
                    ( ) Deixar na fila da equipe  (●) Para um membro: [Lucas ▾]

Lucas será notificado.
                                  [Cancelar]  [Delegar]
```

- **Escolha explícita entre pessoa e equipe.** As combinações da API (só pessoa; equipe na fila; equipe + membro) viram três caminhos claros. Antes da escolha, o modelo conceitual "a atividade sai da equipe se eu escolher só a pessoa" fica invisível, então a interface diz isso numa dica quando a atividade já está numa equipe: "Ao delegar para uma pessoa, a atividade sai da fila da equipe Trabalhista."
- **Feedback:** "Atividade delegada para Lucas." A atividade some de "Minhas" de quem delegou (se era dele), e o snack-bar explica isso para não parecer que ela sumiu.

## 6. Detalhe da atividade

```
Atividades › Protocolar contestação
Protocolar contestação                          [Concluir]   ⋮ (Bloquear, Delegar, Editar, Cancelar, Excluir)
● Em andamento · ▲ Alta · vence em 3 dias (09/12) · 👤 Rafael · equipe Trabalhista
Processo 0001234-91… · Cliente Ana Souza

Descrição …

[ Comentários 4 ] [ Histórico ] [ Documentos 2 ]
```

- **O botão primário é a próxima transição** ([04 §5](../04-padroes-de-interacao.md#5-transições-de-status)). Quando bloqueada, aparece a faixa "Bloqueada desde 03/12 por Lucas: '{motivo do comentário}'" com [Desbloquear].
- **Comentários (HU29):** lista cronológica (mais antigos em cima, como uma conversa) e campo fixo embaixo com rascunho. Comentar notifica o responsável, e a dica avisa: "Rafael será notificado."
- **Histórico (HU29):** linha do tempo das mudanças (quem, quando, de → para), em linguagem natural: "Lucas mudou o status de A fazer para Em andamento".

## 7. Como validar

- **H3:** atividades atrasadas por usuário ao longo de 4 semanas de uso real.
- **Tarefas de teste:** (a) Lucas: "Quais atividades você tem para hoje? Comece a primeira." (b) Rafael: "Crie uma atividade para o processo X e passe para o Lucas." (c) Helena: "A contestação do processo X já foi feita?" Metas: (a) < 20 s; (b) < 60 s; (c) < 30 s.
- **Observar se o arrastar no quadro é descoberto** e se o menu alternativo é usado.
