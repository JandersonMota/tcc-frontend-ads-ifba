# 01 – Estratégia e usuários

## 1. O problema

Escritórios de advocacia pequenos (até ~10 pessoas) espalham o trabalho em planilha (financeiro), aplicativo de mensagens (delegação) e outro sistema (processos). O resultado é retrabalho, tarefa esquecida, prazo perdido e nenhuma visão de quanto cada cliente rende.

O diferencial do Juridora não é ter mais funções que os concorrentes, e sim **ser mais fácil de usar** que as ferramentas jurídicas existentes (`doc-mvp`, visão do produto). Por isso a UX é o próprio produto, não acabamento.

## 2. Quem usa: personas × grupos × permissões

As personas vêm do `doc-mvp` e ainda são **hipóteses a validar com entrevistas**. Cada uma corresponde a um grupo padrão do backend, e o grupo define o que a interface mostra.

| Persona | Grupo | Pergunta que o sistema precisa responder | O que vê no menu | Contexto de uso |
|---|---|---|---|---|
| **Helena**, 42, sócia | Proprietário (todas as permissões) | "Como está o escritório hoje?" | Tudo, incluindo Configurações e Auditoria | Desktop no escritório; celular à noite para conferir |
| **Rafael**, 29, advogado | Advogado | "O que preciso fazer e em que processo?" | Painel, Clientes, Processos, Atividades | Desktop; celular no fórum entre audiências |
| **Lucas**, 22, estagiário | Estagiário | "O que é para hoje?" | Painel, Clientes (leitura), Processos, Atividades | Celular e desktop; pouca experiência |
| **Carla**, 35, gerente | Gerente | "O que vence esta semana e quem está atrasado?" | Painel com bloco financeiro, Financeiro, Equipes | Desktop, uso intenso de listas e filtros |

**Persona negativa:** departamento jurídico corporativo que exige SSO e integrações sob medida. Ela não orienta nenhuma decisão do MVP.

### Implicações de design por persona

- **Helena:** o painel é a tela de entrada e precisa responder em 5 segundos "o que exige minha atenção" (Shneiderman, "visão geral primeiro"). Toda configuração perigosa (permissões, grupo Proprietário, exclusões) tem consequência explicada antes de confirmar.
- **Rafael:** cadastrar um processo em **menos de 2 minutos**. O backend só exige o número CNJ, então a tela pede só ele e mostra o resto como opcional. No celular, a ficha do processo, os prazos e a próxima audiência precisam caber numa tela sem zoom.
- **Lucas:** "Minhas atividades" ordenadas por prazo, com ações de status grandes ("Iniciar", "Concluir") e linguagem sem jargão de sistema. Ele erra mais por engano (modelo mental), então a interface explica o que cada status significa.
- **Carla:** listas densas, filtros combináveis que ficam guardados na URL, totais visíveis e registro de pagamento em poucos passos. Erros financeiros (pagamento acima do saldo, estorno) precisam ser prevenidos e reversíveis.

## 3. Jornada principal (ativação)

O "momento aha" do Juridora acontece quando **a dona do escritório vê, no painel, atividades e prazos reais da equipe**. Até lá, o caminho é longo (`doc-mvp`, fluxo principal), e cada etapa é um ponto de abandono:

```
Cadastrar escritório → 1º login → cadastrar usuário → cadastrar cliente
→ cadastrar processo → criar e delegar atividade → ver no painel
```

**Decisão:** o painel do primeiro acesso mostra uma **lista de primeiros passos** (efeito Zeigarnik, gradiente de objetivo). Ela é derivada dos dados reais: `GET /api/painel` com `clientes.ativos = 0`, processos zerados etc. Some sozinha quando os 4 passos estão feitos e pode ser dispensada. Não há culpa artificial nem contagem regressiva (ética: matriz de Eyal → "facilitador").

## 4. Hipóteses (Lean UX)

Formato: *Acreditamos que [resultado] será alcançado se [persona] conseguir [benefício] com [solução]. Saberemos quando [sinal e métrica].*

| # | Hipótese | Sinal de sucesso | Risco se errada |
|---|---|---|---|
| H1 | O escritório chega ao "momento aha" na 1ª sessão se Helena tiver uma **lista de primeiros passos** no painel vazio | ≥ 70% dos escritórios novos cadastram cliente + processo + atividade em até 24 h | Alto: ativação é o gargalo do SaaS |
| H2 | Rafael cadastra processo em < 2 min se o formulário pedir **só o número CNJ**, com o resto opcional e recolhido | Tempo mediano < 2 min no teste de usabilidade; ≥ 90% de sucesso sem ajuda | Médio |
| H3 | Lucas não esquece tarefas se **"Minhas atividades"** abrir ordenada por prazo, com atrasadas destacadas e notificação de delegação | Atividades atrasadas por usuário caem ≥ 30% em 4 semanas (uso real) | Alto: é a dor da persona |
| H4 | Carla registra pagamentos sem erro se o formulário **já trouxer o saldo como valor** e a data de hoje | Taxa de erro 422 `pagamento-acima-do-saldo` < 1% dos envios | Baixo |
| H5 | Com a **renovação automática enquanto há uso** (e rascunho para os casos de inatividade longa ou do limite de 12 h), ninguém é interrompido no meio do trabalho nem perde o que digitou | Nenhum relato de "a sessão caiu" ou "perdi o que digitei" no teste; nenhuma sessão encerrada com clique ou tecla nos 2 min anteriores | Alto: frustração direta |

## 5. Como saberemos que funcionou (HEART)

| Dimensão | Objetivo | Sinal | Métrica |
|---|---|---|---|
| **Task success** | Tarefas centrais sem ajuda | Conclusão dos cenários de teste | Taxa de sucesso ≥ 90%; tempo: cliente PF < 90 s, processo < 2 min, pagamento < 45 s |
| **Happiness** | Percepção de facilidade (o diferencial do produto) | Questionário pós-teste | **SUS ≥ 75** (acima da média de 68); SEQ ≥ 6/7 por tarefa |
| **Adoption** | Escritório usa além do cadastro | Uso de atividades e financeiro | % de escritórios com ≥ 1 atividade delegada em 7 dias |
| **Retention** | Volta ao sistema | Sessões por usuário | Usuários ativos semanais / usuários ativos do escritório ≥ 60% |
| **Engagement** | Hábito saudável: "abrir, resolver, sair" | Ações de status por sessão | Mediana de ≥ 1 mudança de status por sessão (tempo de tela alto **não** é meta) |

**Guardrails** (não podem piorar enquanto as outras sobem): erros 4xx por envio de formulário, exclusões seguidas de recadastro do mesmo documento, pedidos de ajuda.

Métodos e roteiro de teste: ver [08 – Validação e métricas](08-validacao-e-metricas.md).

## 6. Ética

O Juridora é software profissional que guarda dados pessoais e sigilosos (LGPD; sigilo profissional do advogado). Por isso:

- **Nenhum dark pattern.** Não há urgência falsa, confirmshaming, opções pré-marcadas contra o usuário nem cancelamento escondido.
- **O limite do plano Free** (RN09: 2 usuários ativos, 50 clientes, 50 processos, 1 GB) aparece **antes** de ser atingido, de forma neutra e informativa. Quando atingido, a interface explica que leitura, edição, desativação e exportação continuam liberadas. Não existe plano pago no MVP, então a interface **não pode** mostrar botões de "assinar" ou "fazer upgrade".
- **Notificações** são só as 6 que o backend emite (delegação, fila da equipe, comentário, prazo atribuído, audiência atribuída e audiência redesignada), todas ligadas a trabalho do próprio usuário. Não há notificação de marketing.
- **A exportação dos dados** (HU35) é um direito do titular e fica fácil de achar em Configurações, nunca escondida.
