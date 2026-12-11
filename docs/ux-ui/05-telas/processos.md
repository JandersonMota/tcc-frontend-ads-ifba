# Processos (HU14 a HU17, HU27)

**Persona:** Rafael ("Quero cadastrar um processo em menos de dois minutos"). No celular, no fórum, ele precisa consultar prazos, a próxima audiência e o último andamento.

## 1. Lista

**API:** `GET /api/processos?busca=&status=`. Traz todos os status, do mais recente ao mais antigo. A busca cobre número CNJ, classe, assunto e **nome do cliente**.

| Coluna | Conteúdo | Ordenável (`sort`) |
|---|---|---|
| Número CNJ | Formatado, em fonte tabular; link para a ficha | `numeroCnj` |
| Cliente(s) | Nomes de `clientes` (até 2, depois "+N"), cada um com link para a ficha. Vêm ativos e desativados, mas a API não informa a situação (`{id, nome}`), então a lista não marca o desativado | Não |
| Classe / assunto | "Reclamação trabalhista · Horas extras" (2 linhas truncadas, texto completo no `title`) | Não |
| Tribunal | Sigla derivada do número pela API (ex.: TJBA, TRT5) | `tribunal` |
| Status | Badge Ativo / Suspenso / Desativado | `status` |
| Distribuição | `dd/MM/aaaa` | `dataDistribuicao` |

O filtro de status usa chips (Todos · Ativos · Suspensos · Desativados) e o padrão é **Ativos**. A API devolve todos, mas o advogado quase nunca procura processo desativado. O padrão favorece o usuário (efeito padrão).

## 2. Novo / editar processo

**API:** `POST /api/processos` e `PUT /api/processos/{id}`. **Só `numeroCnj` é obrigatório.** Os opcionais são classe, assunto, vara, comarca, data de distribuição (não futura, nem anterior ao ano do número) e valor da causa.

```
Novo processo

Número CNJ
[0001234-91.2026.8.05.0001        ]
20 dígitos, com ou sem pontuação.

▾ Dados do processo (opcional)              ← aberto, porque costumam estar à mão
  Classe            [Procedimento comum cível   ]
  Assunto           [Indenização por dano moral ]
  Vara              [1ª Vara Cível              ]   Comarca [Salvador        ]
  Distribuído em    [15/08/2026 📅]                 Valor da causa [R$ 50.000,00]

Clientes do processo (opcional)
[🔍 Buscar cliente por nome ou CPF/CNPJ     ]  ← chips dos selecionados
Advogados responsáveis (opcional)
[🔍 Buscar usuário                           ]  ← vem preenchido com quem cadastra, se for advogado

                       [Cancelar]  [Cadastrar processo]
```

**Decisões:**

- **Número CNJ primeiro e sozinho,** com máscara aplicada **ao sair** do campo. Aceita colar o número de qualquer jeito (Lei de Postel). Validação do dígito verificador (módulo 97) no cliente, com a mensagem "Número CNJ inválido: confira os dígitos." A confirmação final vem da API.
- **Clientes e advogados já no cadastro,** mesmo sendo chamadas separadas na API (`PUT /{id}/clientes` e `PUT /{id}/advogados`, feitas logo após o `201`). Pela jornada do `doc-mvp`, cadastrar o processo e depois ir à aba Envolvidos é um passo que as pessoas esquecem. Se a 2ª chamada falhar, o processo **continua criado**, e a ficha abre na aba Envolvidos com a mensagem "Processo cadastrado, mas não foi possível vincular os clientes. Tente de novo aqui."
- **Vindo da ficha de um cliente** ("+ Novo processo para este cliente"), o cliente já vem selecionado.
- **Erro `numero-cnj-ja-cadastrado` (409):** "Já existe um processo com este número CNJ. [Abrir processo]".

## 3. Ficha do processo

```
Processos › 0001234-91.2026.8.05.0001
0001234-91.2026.8.05.0001                         [Editar]  ⋮ (Suspender, Desativar, Excluir)
Procedimento comum cível · TJBA · 1ª Vara Cível · Salvador · ● Ativo
Clientes: Ana Souza, João Souza · Advogados: Rafael Lima

┌ Próximo prazo: Contestação · vence em 3 dias (09/12) · Rafael      [Cumprir] ┐
└ Próxima audiência: Conciliação · 10/12 14:30 · Sala 3                        ┘

[ Resumo ] [ Envolvidos ] [ Movimentações ] [ Prazos e audiências ] [ Atividades ] [ Financeiro ] [ Documentos ]
```

**O cabeçalho responde às perguntas do fórum** (o que é, de quem é, qual o status, o que vem a seguir) **sem trocar de aba**. Isso importa no celular, onde cada toque custa mais.

### Aba Envolvidos (HU15)

**API:** `GET /{id}/envolvidos`; `PUT /{id}/clientes`; `PUT /{id}/advogados`; partes por `POST/PUT/DELETE /{id}/partes`.

| Bloco | Interação |
|---|---|
| Clientes | Chips com nome (link para a ficha) + [Editar clientes] abre o autocomplete multisseleção. Só clientes **ativos** podem entrar; quem já estava continua, mesmo se desativado (badge "Desativado" no chip) |
| Advogados responsáveis | Mesmo padrão, com usuários ativos |
| Partes | Tabela agrupada por **polo** (Polo ativo — autor · Polo passivo — réu · Terceiros) com nome, tipo e documento. [+ Adicionar parte] abre um diálogo com polo, tipo (PF/PJ), nome e documento (opcional). Erro `documento-da-parte-repetido` → "Esta parte já está no processo." |

**O polo é rotulado com o termo técnico e o leigo** ("Polo ativo — autor"), porque estagiários confundem os dois. Isso atende à heurística 2 de Nielsen: a linguagem do mundo real dos dois públicos.

### Aba Movimentações (HU16): linha do tempo

```
Movimentações                                          [+ Registrar movimentação]
● 20/08/2026  Sentença publicada                                       ⋮
│             registrada por Rafael em 21/08/2026 09:12
● 18/08/2026  Conclusos para sentença                                  ⋮
```

- **`<ol>` semântica, da mais recente para a mais antiga,** com a data do andamento em destaque e quem registrou, e quando, como metadado.
- **Registrar abre um formulário inline no topo da lista** (data, padrão hoje e não futura; descrição até 2.000 caracteres, com contador), sem trocar de página. Tem rascunho automático ([04 §7](../04-padroes-de-interacao.md#7-sessão-e-autenticação)).
- **Processo suspenso ou desativado:** o botão é substituído pelo aviso "Movimentações só podem ser registradas em processos ativos. [Reativar processo]".
- **Corrigir** (data e descrição) fica no ⋮. **Remover** pede confirmação, porque a remoção é definitiva.

### Aba Prazos e audiências (HU27)

Uma lista única, ordenada por data, com **filtro por tipo** e por status (padrão: pendentes/agendadas).

| Item | Ações | Formulário |
|---|---|---|
| Prazo | Pendente → [Cumprir] [Cancelar] · finalizado → [Reabrir] | Descrição*, data final*, data de início (intimação), prioridade (padrão Média), responsável (padrão: quem agenda) |
| Audiência | Agendada → [Marcar como realizada] [Cancelar] · finalizada → [Reabrir] | Tipo* (Conciliação, Mediação, Instrução, Julgamento, Instrução e julgamento, Una, Justificação, Outra), data e hora*, local ou link, observações, responsável |

- **O prazo vencido** (`vencido: true`) recebe badge "Vencido" (família Erro + ícone) e sobe para o topo.
- **A contagem relativa** ("vence em 3 dias", "vence hoje", "venceu há 2 dias") aparece junto da data absoluta. O relativo é o que importa para agir; o absoluto, para conferir.
- **Local de audiência que é um link** (sessão virtual) vira um botão "Entrar na sala virtual".
- **Atribuir ou redesignar** gera notificação para o responsável. O formulário avisa: "Rafael será notificado."

### Aba Atividades

É a lista de atividades filtrada por `processoId`, com [+ Nova atividade neste processo] e o processo já vinculado. Ver [atividades.md](atividades.md).

### Aba Financeiro (`FINANCEIRO_VISUALIZAR`)

Honorários, contratos e contas a receber do processo, com resumo de valores no topo.

## 4. Como validar

- **Tarefa:** "Cadastre o processo 0001234-91.2026.8.05.0001 da cliente Ana Souza, com o Rafael como advogado." Meta: < 2 min, ≥ 90% de sucesso (H2).
- **Tarefa no celular:** "Você está no fórum. Quando é o próximo prazo deste processo?" Meta: < 15 s.
- **Observar se as pessoas acham "Polo"** e se distinguem cumprir de cancelar prazo.
