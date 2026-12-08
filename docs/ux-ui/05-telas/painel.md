# Painel e agenda

## 1. Painel (HU26)

**Objetivo:** responder em 5 segundos **"o que exige minha atenção agora?"**. É a citação da Helena: "Preciso abrir uma tela e saber como o escritório está." Segue o mantra de Shneiderman: visão geral primeiro, filtro depois, detalhe sob demanda.

**API:** `GET /api/painel?dataDe=&dataAte=` em uma única chamada. O bloco `financeiro` vem `null` sem `FINANCEIRO_VISUALIZAR`, e então **não é desenhado**.

### Hierarquia (de cima para baixo = da mais urgente à menos)

```
Painel                                                Dezembro de 2026 ▾
Bom dia, Helena. Hoje é sexta, 6 de dezembro.

① EXIGE ATENÇÃO (só aparece se houver algo)
┌──────────────────────────────────────────────────────────────────────┐
│ ⚠ 2 prazos vencidos · 3 atividades atrasadas · R$ 4.500 em atraso    │
│   [Ver prazos]          [Ver atividades]       [Ver contas]          │
└──────────────────────────────────────────────────────────────────────┘

② MEU DIA                                    ③ AGENDA · próximos 7 dias
┌─────────────────────────────────┐ ┌──────────────────────────────────┐
│ Minhas atividades (5 de 12)     │ │ seg 09 ● Prazo: Contestação      │
│ ● Alta  Petição inicial  hoje   │ │        0001234-91… · Rafael      │
│ ● Média Revisar contrato amanhã │ │ ter 10 ◆ Audiência de conciliação│
│ …                               │ │        14:30 · TRT5 · Helena     │
│ [Ver todas as minhas]           │ │ [Abrir agenda]                   │
└─────────────────────────────────┘ └──────────────────────────────────┘

④ ESCRITÓRIO
┌──────────┐ ┌──────────────┐ ┌───────────────┐
│ Clientes │ │ Processos    │ │ Atividades    │
│ 87 ativos│ │ 142 ativos   │ │ 13 pendentes  │
│          │ │ 6 suspensos  │ │ 3 atrasadas   │
└──────────┘ └──────────────┘ └───────────────┘

⑤ FINANCEIRO · dezembro (só com FINANCEIRO_VISUALIZAR)
┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐ ┌──────────────┐
│ Receitas │ │ Despesas │ │ Saldo    │ │ A receber    │ │ A pagar      │
│ R$ 32.400│ │ R$ 11.900│ │ R$ 20.500│ │ R$ 18.000    │ │ R$ 6.200     │
│          │ │          │ │          │ │ R$ 4.500 atr.│ │ —            │
└──────────┘ └──────────┘ └──────────┘ └──────────────┘ └──────────────┘
Contas vencendo ou atrasadas: João Souza · R$ 2.000 · venceu há 3 dias …
```

**Decisões:**

- **① "Exige atenção" junta as exceções** (prazos vencidos, atividades atrasadas e contas em atraso) numa faixa única no topo. Ela **some quando não há nada**: uma faixa sempre presente vira banner e ninguém lê (cegueira a banners). Cada número leva à lista **já filtrada**.
- **② e ③ vêm antes dos indicadores,** porque para Lucas e Rafael "o que é para hoje" importa mais que totais (persona P3: "Me diga o que é para hoje").
- **Todo indicador é clicável** e abre a lista com o filtro equivalente (jornada da Helena: "Indicadores clicáveis levando às listas"). Exemplo: "6 suspensos" → `/processos?status=SUSPENSO`.
- **Número com contexto:** "142 **ativos**" e não só "142"; e o período sempre visível no bloco financeiro ("dezembro"). Número sem referência não informa.
- **O seletor de período** (mês atual por padrão; mês anterior; personalizado) afeta **só o financeiro**, e por isso fica no título desse bloco, não no topo da página (Norman: mapeamento).
- **Valores negativos** (saldo) têm sinal "−" **e** cor de erro; a cor nunca é o único sinal.
- **Saudação curta e útil** (data por extenso). Sem texto de marketing (Krug: corte metade das palavras).

### Estados

| Estado | Comportamento |
|---|---|
| Primeiro acesso (tudo zerado) | No lugar de ① a ⑤, aparece **"Primeiros passos"**: ☐ Convide sua equipe · ☐ Cadastre um cliente · ☐ Cadastre um processo · ☐ Crie e delegue uma atividade. Cada item é um link; os concluídos aparecem marcados (dado real do painel). Botão "Dispensar" |
| Parcial (alguns dados) | Primeiros passos reduzidos a uma linha recolhível no topo, até completar |
| Carregando | *Skeleton* com o mesmo formato dos blocos (evita deslocamento de layout) |
| Erro | `jd-estado`: "Não foi possível carregar o painel." [Tentar de novo] |

### Responsivo

No celular, a ordem é ① → ② → ③ → ④ → ⑤, em uma coluna. Os indicadores de ④ e ⑤ viram uma faixa com rolagem horizontal e indicação visual de que há mais.

## 2. Agenda

**Objetivo:** "O que vence esta semana?" (Carla e Rafael) em todos os processos.

**API:** o painel traz os prazos vencidos e os dos próximos 7 dias, e as próximas audiências (`agenda`). Para um período maior, seria preciso consultar prazos e audiências processo a processo, o que **não é viável**. Por isso, no MVP, **a agenda mostra a janela do painel** (vencidos + 7 dias) e deixa isso explícito no subtítulo.

```
Agenda · vencidos e próximos 7 dias
[Todos ▾ Prazos | Audiências]  [Só os meus ☐]

VENCIDOS
 ⚠ qua 04/12  Prazo  Contestação · 0001234-91.2026.8.05.0001 · Rafael   [Cumprir]
HOJE · sex 06/12
 ◆ 14:30      Audiência de conciliação · TRT5 · Sala 3 · Helena          [Abrir]
SEG 09/12
 ● Prazo  Manifestação sobre laudo · 0009876-36… · Lucas · Alta          [Cumprir]
```

- **Agrupamento cronológico** com cabeçalhos de dia (organização exata: quem procura uma data já sabe o que quer).
- **Tipos diferenciados por forma** (● prazo, ◆ audiência) **e** por texto, não só por cor.
- **Ação rápida "Cumprir"** inline para prazo pendente, sem abrir o processo, com [Desfazer] no snack-bar (chama `reabrir`).

**Lacuna (registrada em [02 §5](../02-arquitetura-da-informacao.md#5-lacunas-da-api-que-afetam-a-experiência)):** uma consulta de prazos e audiências do escritório por período (ex.: `GET /api/agenda?de=&ate=`) permitiria visão de mês e calendário.

## 3. Como validar

- **Teste de 5 segundos:** mostrar o painel por 5 s e perguntar "O que precisa de atenção hoje?". Meta: ≥ 4 de 5 respondem certo.
- **Cliques nos indicadores** (eventos de navegação a partir do painel). Se ninguém clica num bloco, ele é candidato a sair.
