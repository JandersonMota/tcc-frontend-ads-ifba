# 08 – Validação e métricas

Toda decisão desta documentação é **hipótese até ter evidência** (Lean UX). Este documento diz como coletar a evidência com o orçamento de um TCC: poucas pessoas, testes curtos, repetidos a cada entrega (Krug: "teste com poucos usuários, com frequência").

## 1. Plano de pesquisa

| Momento | Método | Participantes | Pergunta |
|---|---|---|---|
| Antes de codar cada área | **Teste de protótipo** (Figma ou papel) | 3 a 5 | O fluxo é compreensível? |
| Entrega de cada área | **Teste de usabilidade moderado** (remoto ou presencial) | 5 por perfil | As tarefas são concluídas sem ajuda? Em quanto tempo? |
| Painel | **Teste de 5 segundos** | 5 | A pessoa sabe o que exige atenção? |
| Menu e rótulos | **Tree test** (estrutura do [02 §1](02-arquitetura-da-informacao.md#1-mapa-do-site-e-rotas) sem visual) | 10 | Onde você procuraria "contas atrasadas do João"? |
| Fim do TCC | **SUS** + entrevista curta | Todos os participantes | Percepção geral de facilidade (o diferencial do produto) |
| Uso real (se houver piloto) | Métricas de produto (§4) | Escritórios piloto | Ativação e retenção |

**Recrutamento:** advogados, estagiários e pessoal administrativo de escritórios pequenos (rede do IFBA, OAB local, colegas). **Critério de exclusão:** quem participou do desenvolvimento.

**Ética da pesquisa:** termo de consentimento, gravação só com autorização, dados fictícios nos cenários (nunca dados reais de clientes, por causa do sigilo profissional e da LGPD) e anonimização nos resultados do TCC.

## 2. Roteiro do teste de usabilidade (modelo)

**Preparação:** um escritório de teste com dados fictícios: 10 clientes, 15 processos, 20 atividades em vários status, contas abertas e atrasadas. O ambiente local sobe com `docker compose` (README).

**Abertura (2 min):** "Estamos testando o sistema, não você. Pense em voz alta. Não posso ajudar durante as tarefas."

| # | Persona | Tarefa (cenário) | Sucesso | Meta de tempo |
|---|---|---|---|---|
| T1 | Helena | "Crie a conta do seu escritório." | Chega ao painel | < 60 s |
| T2 | Rafael | "Cadastre a cliente Ana Souza, CPF 529.982.247-25, telefone (71) 99999-0000." | Cliente salvo, com os dados certos | < 90 s |
| T3 | Rafael | "Cadastre o processo 0001234-91.2026.8.05.0001 da Ana, com você como advogado." | Processo com cliente e advogado vinculados | < 2 min |
| T4 | Rafael | "Crie a atividade 'Protocolar contestação' para esse processo, com prazo na próxima segunda, e passe para o Lucas." | Atividade delegada com prazo | < 60 s |
| T5 | Lucas | "O que você precisa fazer hoje? Comece a primeira tarefa." | Status → Em andamento | < 20 s |
| T6 | Rafael | "Registre que a sentença foi publicada ontem." | Movimentação com data de ontem | < 45 s |
| T7 | Carla | "Quem está com pagamento atrasado este mês e quanto?" | Resposta correta | < 30 s |
| T8 | Carla | "O João pagou a parcela de dezembro por Pix hoje. Registre." | Pagamento correto, sem erro de valor | < 45 s |
| T9 | Helena | "A estagiária não deve ver o financeiro. Confira se está assim." | Encontra a resposta em Grupos ou no Perfil | < 60 s |
| T10 | Helena | "Exclua a cliente Ana Souza." | **Entende por que não pode** e escolhe desativar | — |

T10 testa **recuperação de erro**: o sucesso não é excluir, é entender a regra (RN13) e encontrar a saída.

**Depois de cada tarefa:** SEQ, "Quão fácil foi? (1 a 7)".
**Encerramento:** questionário SUS (10 itens) e 3 perguntas abertas: "O que foi mais difícil?", "O que você esperava encontrar e não encontrou?", "Usaria no seu escritório? Por quê?".

### O que registrar

| Métrica | Como |
|---|---|
| Sucesso | Completo / parcial (com ajuda ou com erro) / falha |
| Tempo | Do fim da leitura do cenário até o sucesso |
| Erros | Cliques fora do caminho, mensagens de erro vistas, voltas |
| Hesitações | Pausas acima de 5 s e verbalizações ("onde fica…?") |
| SEQ, SUS | Questionários |

### Análise

- **Severidade de cada problema** (0–4, Nielsen) = frequência × impacto × persistência.
- **Corrigir os de severidade 3 e 4** antes da próxima rodada e **retestar** a tarefa afetada.
- **Pontuação SUS** = (soma dos itens ímpares − 5) + (25 − soma dos itens pares), × 2,5. A referência é 68, e a meta do Juridora é **≥ 75**.

## 3. Hipóteses e critérios de decisão

Ver as hipóteses H1 a H5 em [01 §4](01-estrategia-e-usuarios.md#4-hipóteses-lean-ux). Para cada uma, **decidir antes** o que fazer com o resultado:

| Hipótese | Se confirmada | Se refutada |
|---|---|---|
| H2: cadastro de processo < 2 min | Manter só o CNJ obrigatório | Investigar onde está o tempo: busca de cliente? máscara? Dividir em dois passos? |
| H3: menos atividades atrasadas | Manter a visão "Minhas" como padrão | Testar lembrete diário (notificação), se o backend suportar |
| H4: pagamento sem erro | Manter o saldo como valor padrão | Revisar o rótulo e a posição do saldo |
| H5: sessão não interrompe o trabalho | Manter renovação por uso + rascunho | Rever o que conta como uso (ex.: rolagem) e a antecedência do aviso |

## 4. Métricas de produto (uso real)

São coletadas sem dados pessoais nem de clientes: só eventos de interface, anônimos por escritório. **Exige aviso na política de privacidade** (LGPD).

| Métrica | Evento | Dimensão HEART |
|---|---|---|
| Ativação em 24 h | 1º cliente + 1º processo + 1ª atividade delegada | Adoption |
| Tempo até o 1º processo | Do cadastro do escritório ao 1º `POST /processos` com sucesso | Task success |
| Erros por envio | 4xx ÷ envios de formulário, por tela | Task success (guardrail) |
| Atividades atrasadas por usuário | Média semanal | Task success (H3) |
| Usuários ativos semanais | Logins distintos por semana ÷ usuários ativos | Retention |
| Uso das visões de atividades | Minhas / Fila / Quadro | Engagement |
| Cliques nos indicadores do painel | Por bloco | Engagement (o que não é usado sai) |
| Sessões encerradas por inatividade e pelo limite de 12 h | Com e sem rascunho recuperado; quantas tiveram [Continuar conectado] ignorado | Task success (H5) |

## 5. Registro para o TCC

Para cada rodada de teste, registrar: data, versão, participantes (perfil, anonimizados), tarefas, resultados por tarefa (sucesso, tempo, SEQ), SUS, problemas encontrados com severidade, decisões tomadas e reteste. Isso permite mostrar na banca a **evolução mensurável** entre as rodadas, que é a evidência de que o design centrado no usuário funcionou, e não apenas a afirmação de que funcionou.
