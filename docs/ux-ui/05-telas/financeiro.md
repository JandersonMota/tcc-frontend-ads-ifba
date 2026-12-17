# Financeiro (HU22 a HU25, HU31, HU32)

**Personas:** Carla ("Quero saber o que vence esta semana e quem está atrasado") e Helena ("não sei quanto cada cliente rende"). **Visível só com `FINANCEIRO_VISUALIZAR`** (por padrão, Proprietário e Gerente).

## 1. Modelo conceitual

O financeiro do backend tem muitos conceitos encadeados. Se o usuário não entender a relação entre eles, vai errar por **engano**, não por deslize (Norman). A interface ensina o modelo com **uma frase em cada tela** e **links entre as entidades**:

```
Contrato (o que foi combinado com o cliente, com valor e vigência)
   └── Honorário (quanto cobrar por um processo: fixo, parcelado ou por etapa)
          └── Conta a receber (cada cobrança, com vencimento) ── pode ser parcelada
                 └── Pagamento (cada valor recebido) ──▶ gera Receita no caixa
Conta a pagar (fornecedor) └── Pagamento ──▶ gera Despesa no caixa
Receita/Despesa avulsa (entrou ou saiu do caixa sem conta)
```

Essa explicação aparece como um texto curto e recolhível ("Como o financeiro funciona") no estado vazio de cada lista, não como manual separado (Krug: ninguém lê o manual).

## 2. Navegação da seção

Abas locais: **A receber · A pagar · Honorários · Contratos · Caixa · Relatórios.** A primeira é "A receber", porque é a pergunta diária da Carla.

## 3. Contas a receber e a pagar (HU23, HU24, HU31)

```
Financeiro › A receber                       [Parcelar]  [+ Nova conta a receber]
[🔍] Status [Abertas e atrasadas ▾]  Vencimento [este mês ▾]  Cliente [▾]  Categoria [▾]
Em aberto R$ 18.000,00 · Atrasado R$ 4.500,00 · nesta seleção                    23 contas
┌────────────┬───────────────────────────┬──────────────┬────────────┬───────────┬──────────┬───┐
│ Vencimento │ Descrição                 │ Cliente      │ Valor      │ Saldo     │ Status   │   │
├────────────┼───────────────────────────┼──────────────┼────────────┼───────────┼──────────┼───┤
│ 03/12/2026 │ Honorários (2/3)          │ João Souza   │ R$ 2.000,00│ R$ 2.000,00│⚠ Atrasada│ ⋮ │
│ 15/12/2026 │ Consulta                  │ Ana Souza    │   R$ 300,00│  R$ 100,00│ Aberta   │ ⋮ │
└────────────┴───────────────────────────┴──────────────┴────────────┴───────────┴──────────┴───┘
```

- **Totais da seleção acima da tabela,** que respondem "quanto?" antes de "quais?" (mantra de Shneiderman).
- **Valor e saldo alinhados à direita,** em fonte tabular. Quando há pagamento parcial, a linha mostra o saldo (`saldo < valor`) com barra de progresso fina.
- **O filtro de status padrão é "Abertas e atrasadas"** (o trabalho a fazer). Pagas e canceladas ficam a um clique.
- **Ação rápida na linha:** [Registrar recebimento] para contas abertas ou atrasadas, sem abrir a conta.
- **"A pagar"** tem o mesmo layout, com **Fornecedor** no lugar de Cliente (simetria = aprende uma, sabe as duas).

### Nova conta

Os obrigatórios espelham a API. **A receber:** cliente (ativo), descrição, valor e vencimento. **A pagar:** fornecedor, descrição, valor e vencimento. Os opcionais são honorário (a receber, do mesmo cliente), categoria e centro de custo.

- **Escolher o honorário preenche o cliente** e mostra quanto ainda cabe: "Honorário de R$ 6.000,00: R$ 2.000,00 ainda não cobrados." Isso evita o erro de passar do valor do honorário.
- **Categoria:** o select mostra só as categorias do tipo certo (receita ou despesa) e tem o atalho "+ Nova categoria" sem sair do formulário.

### Parcelar (RF35)

```
Parcelar conta a receber
Cliente [Ana Souza]   Descrição [Honorários]   Valor total [R$ 1.000,00]
Parcelas [3 ▾]        1º vencimento [10/01/2027]

Prévia
 1/3  Honorários (1/3)  10/01/2027  R$ 333,34
 2/3  Honorários (2/3)  10/02/2027  R$ 333,33
 3/3  Honorários (3/3)  10/03/2027  R$ 333,33
                                   [Cancelar]  [Criar 3 contas]
```

- **Prévia ao vivo, calculada no cliente com a mesma regra da API:** os centavos de diferença ficam na 1ª parcela, o vencimento é mensal e, em mês mais curto, cai no último dia. A pessoa vê o resultado **antes** de confirmar (golfo de avaliação fechado antes da ação).
- **O botão diz o que vai acontecer:** "Criar 3 contas".
- **Uma parcela não pode ser excluída sozinha** (422 `parcela-de-parcelamento`). O menu da parcela oferece "Cancelar parcela" e "Excluir parcelamento inteiro" (este só sem pagamentos), cada um com a consequência explicada.

### Registrar pagamento (HU24)

```
Registrar recebimento · Honorários (2/3) · João Souza
Saldo da conta: R$ 2.000,00
Valor recebido   [R$ 2.000,00]   ← vem preenchido com o saldo
Data             [06/12/2026 📅]  ← hoje; não aceita futuro
Forma            ( Pix ) ( Boleto ) ( Cartão ) ( Dinheiro ) ( Transferência )
                                            [Cancelar]  [Registrar recebimento]
```

- **Valor preenchido com o saldo e data de hoje:** o caso mais comum (pagamento total, hoje) fica a **um clique** (H4; efeito padrão a favor do usuário).
- **Valor acima do saldo:** é bloqueado no cliente com a mensagem "O valor passa do saldo da conta (R$ 2.000,00)." O 422 `pagamento-acima-do-saldo` vira só uma rede de segurança.
- **Depois de registrar:** "Recebimento registrado. A conta está paga." (ou "Restam R$ 500,00."). Não há "desfazer" no snack-bar, porque estornar é uma ação deliberada, com registro na auditoria.
- **Estorno:** na lista de pagamentos da conta, [Estornar] com a confirmação "Estornar o recebimento de R$ 2.000,00 de 06/12/2026? A receita gerada no caixa também sai e a conta volta a ficar em aberto."

## 4. Honorários (HU22) e contratos (HU31)

| Tela | Obrigatórios (API) | Destaques de interface |
|---|---|---|
| Honorário | Cliente, processo (do cliente, não desativado), tipo (Fixo, Parcelado, Por etapa), valor, descrição | Escolher o processo filtra os clientes daquele processo (e vice-versa). Contrato opcional, e só os vigentes do mesmo cliente aparecem. A ficha mostra **cobrado × recebido × a cobrar** e as contas ligadas |
| Contrato | Cliente, objeto, valor, início; fim opcional (não antes do início) | Na ficha: **valor do contrato, honorários vinculados e disponível** (`valorHonorarios`, `valorDisponivel`) como barra. Contrato vigente com fim passado ganha o badge "Vencido" e a sugestão [Encerrar]. Documentos anexáveis (o contrato assinado) |

## 5. Caixa: receitas e despesas (HU25)

- **Uma tela com as duas listas lado a lado no desktop** (ou abas no celular), com o período no topo e o **saldo do período**. Os totais de Receitas e Despesas ficam na cor do texto, com um marcador azul (receitas) ou laranja (despesas) ao lado do rótulo; o saldo só muda de cor quando negativo: vermelho, sinal "−" e ícone de alerta ([03 §1](../03-design-system.md)).
- **Filtro de origem:** "Lançadas à mão" (`AVULSA`) | "De pagamentos" (`PAGAMENTO`).
- **Lançamento gerado por pagamento** mostra o ícone de link e "Gerada pelo recebimento da conta Honorários (2/3)", e **não é editável nem excluível** (422 `lancamento-de-pagamento`). As ações não aparecem, e a dica explica: "Para alterar, estorne o pagamento na conta."
- **A data do lançamento** não pode ser futura (o calendário bloqueia).

## 6. Relatórios (HU32)

**API:** `relatorios/fluxo-de-caixa` (agrupamento por dia ou mês), `por-categoria` e `por-centro-custo`, todos com `formato=csv` para exportar.

| Relatório | Visualização | Por quê |
|---|---|---|
| Fluxo de caixa | **Colunas** de receitas e despesas por mês + **linha** de saldo acumulado; a parte projetada (contas em aberto) fica tracejada, com legenda "Projetado" | Comparar entradas e saídas no tempo; o tracejado diferencia realizado de previsto sem depender da cor |
| Por categoria | **Barras horizontais** ordenadas do maior para o menor, com valor e % na ponta | Barras são mais fáceis de comparar que pizza; o rótulo direto dispensa a legenda |
| Por centro de custo | Tabela com receitas, despesas e resultado (negativo com "−" e em vermelho; receitas e despesas nos gráficos em azul e laranja, [03 §1](../03-design-system.md)) | São poucos itens com três números cada, e a tabela é mais precisa |

- **Todo gráfico tem uma tabela equivalente** ("Ver como tabela"), que serve à acessibilidade e a quem quer o número exato.
- **[Exportar CSV]** usa o mesmo período e os mesmos filtros da tela.
- **Período padrão: mês atual,** com atalhos (este mês, mês passado, este ano, personalizado). O fluxo de caixa limita o período (até 366 dias por dia, 60 meses por mês) e a interface avisa antes de ultrapassar.

## 7. Como validar

- **Tarefas (Carla):** (a) "Quem está atrasado este mês e quanto?"; (b) "O João pagou a parcela de dezembro por Pix hoje. Registre."; (c) "Parcele R$ 1.000 em 3 vezes para a Ana."; (d) "O escritório teve lucro em novembro?".
- **Metas:** (b) < 45 s; erro de valor em (b) < 1% (H4); (c) a pessoa confere a prévia antes de confirmar.
- **Observar se o modelo conceitual** (honorário × conta × pagamento × receita) faz sentido: pedir para a pessoa explicar com as próprias palavras depois das tarefas.
