# Clientes (HU13)

**Persona:** Rafael cadastra, Helena consulta, Lucas só vê (Estagiário tem `CLIENTE_VISUALIZAR`). **Meta:** cliente PF cadastrado em **menos de 90 segundos**.

## 1. Lista

**API:** `GET /api/clientes?busca=&situacao=ATIVO|DESATIVADO|TODOS` (o padrão é só os ativos). A busca cobre nome e documento, com ou sem pontuação.

| Coluna | Conteúdo | Ordenável |
|---|---|---|
| Nome | Nome ou razão social + ícone PF/PJ com rótulo acessível ("Pessoa física") | Sim |
| CPF/CNPJ | Formatado | Não |
| Telefone principal | 1º de `telefones`; no celular, link `tel:` | Não |
| Situação | Badge Ativo/Desativado (só quando o filtro inclui desativados) | Não |
| ⋮ | Editar · Desativar/Reativar · Excluir (por permissão) | — |

- **O filtro "Situação"** é um `mat-button-toggle` (Ativos | Desativados | Todos), porque três opções visíveis custam menos que um select (Lei de Hick).
- **Ação primária:** [+ Novo cliente] (`CLIENTE_CRIAR`).
- **Limite do plano:** ver a faixa em [04 §9](../04-padroes-de-interacao.md#9-limites-do-plano-rn09). O limite conta clientes ativos **e** desativados.

## 2. Novo / editar cliente

**API:** `POST /api/clientes` e `PUT /api/clientes/{id}`. **Obrigatórios: `tipo`, `nome`, `documento`, `telefones` (1 a 5).** Todo o resto é opcional. Nacionalidade, estado civil e profissão são **só de PF**: enviá-los num PJ dá 400.

```
Novo cliente

Tipo de cliente
( Pessoa física ) ( Pessoa jurídica )          ← mat-button-toggle, PF marcado

Nome completo                                  ← "Razão social" se PJ
[                                            ]
CPF                                            ← "CNPJ" se PJ (aceita alfanumérico)
[000.000.000-00      ]
Telefone principal
[(71) 99999-0000     ]
+ Adicionar outro telefone

E-mail (opcional)
[                                            ]

▸ Qualificação (opcional)   ← só PF: nacionalidade, estado civil, profissão
▸ Endereço (opcional)       ← CEP primeiro; preenche o resto

                          [Cancelar]  [Cadastrar cliente]
```

**Decisões (cada uma corrige um problema encontrado no protótipo LexFlow):**

| Decisão | Princípio | Problema evitado |
|---|---|---|
| Só 4 campos obrigatórios, iguais aos da API | Lei de Tesler; guia `doc-mvp` "Poucos campos obrigatórios" | O protótipo exigia ~15 campos |
| Trocar PF/PJ **muda rótulos e máscara** do mesmo campo, em vez de esconder grupos inteiros | Norman: modelo conceitual (é o mesmo dado: nome/documento) | Campos escondidos e obrigatórios bloqueavam o envio de PJ |
| Ao trocar PF→PJ com qualificação preenchida, **a qualificação é descartada no envio** e um aviso aparece no lugar do painel: "Qualificação só se aplica a pessoa física." | Prevenção de erro (400 da API) | — |
| Ao trocar o tipo, o documento é mantido e revalidado | Não apagar o que a pessoa digitou | — |
| Telefones como lista dinâmica (1 a 5) | Restrições: a interface só permite o que a API aceita | 3 telefones fixos com selects obrigatórios mesmo vazios |
| CEP preenche o endereço, mas tudo continua editável | Lei de Tesler: o sistema absorve a complexidade | — |
| Estado civil com as opções da API: Solteiro(a), Casado(a), Separado(a), Divorciado(a), Viúvo(a), União estável | Consistência com o domínio | Opções duplicadas e em inglês no protótipo |
| Botão "Cadastrar cliente" (verbo + objeto) | Microcopy | — |

**Erros específicos:**

| Código | Onde | Mensagem |
|---|---|---|
| Dígito verificador (cliente) | Campo documento, ao sair | "CPF inválido: confira os 11 dígitos." / "CNPJ inválido: confira os 14 caracteres." |
| `documento-ja-cadastrado` (409) | Campo documento | "Já existe um cliente com este CPF no escritório (inclusive entre os desativados). [Abrir cadastro]" |
| `limite-do-plano` (422) | Diálogo | Ver [04 §9](../04-padroes-de-interacao.md#9-limites-do-plano-rn09) |

## 3. Ficha do cliente

```
Clientes › Ana Souza
Ana Souza                                      [Editar]  ⋮ (Desativar, Excluir)
Pessoa física · CPF 529.982.247-25 · (71) 99999-0000 · ana@exemplo.com
● Ativo · cliente desde 12/03/2026

[ Dados ] [ Processos 3 ] [ Financeiro ] [ Documentos 5 ]
```

| Aba | API | Conteúdo |
|---|---|---|
| Dados | `GET /api/clientes/{id}` | Qualificação, endereço, telefones (com `tel:` e WhatsApp *deep link*, porque escritórios falam com clientes por WhatsApp) |
| Processos | `GET /api/clientes/{id}/processos` | Lista de processos com badge de status; [+ Novo processo para este cliente] já com o cliente vinculado |
| Financeiro (`FINANCEIRO_VISUALIZAR`) | Contas a receber, honorários e contratos filtrados por `clienteId` | Resumo no topo: **"Em aberto: R$ X · Atrasado: R$ Y · Recebido no ano: R$ Z"**. Responde "quanto este cliente rende/deve?" (frustração da Helena) |
| Documentos | `/api/clientes/{id}/documentos` | Ver [04 §11](../04-padroes-de-interacao.md#11-upload-de-documentos) |

**O cabeçalho da ficha** concentra o que o usuário mais precisa para **identificar e contatar** o cliente, sem abrir aba nenhuma (reconhecer em vez de lembrar).

**Cliente desativado:** faixa neutra no topo, "Cliente desativado em 02/11/2026. Ele não aparece nas buscas para novos processos e cobranças.", com [Reativar]. Os dados continuam visíveis.

## 4. Como validar

- **Tarefas de teste:** (a) "Cadastre a cliente Ana Souza, CPF 529.982.247-25, telefone (71) 99999-0000"; (b) "Cadastre a empresa X Ltda, CNPJ …"; (c) "Descubra quanto a Ana deve ao escritório".
- **Metas:** (a) < 90 s e (b) < 90 s, com 100% de sucesso; (c) ≥ 80% sem ajuda.
- **Métrica em uso real:** percentual de cadastros com o painel "Qualificação" aberto. Se for alto, considerar trazê-lo aberto por padrão para PF.
