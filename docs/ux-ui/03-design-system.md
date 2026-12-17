# 03 – Design system

Base técnica: **Angular Material 22 (Material 3)**, já instalado no projeto. Usamos os componentes do Material como estão, personalizando só os **tokens** (cor, tipografia, forma, densidade). Não criamos componentes visuais próprios onde o Material já resolve: isso dá consistência de graça e acessibilidade testada (Lei de Jakob; Shneiderman, regra 1).

## 1. Tokens de cor

Contraste calculado pela fórmula da WCAG 2.2. **Todos os pares abaixo passam no nível AA**: 4,5:1 para texto e 3:1 para bordas e componentes.

### Tema claro (padrão)

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `--jd-primaria` | `#1F4E8C` | Botão primário, links, item ativo do menu, foco | 8,31:1 com branco |
| `--jd-primaria-hover` | `#173B6B` | Hover e pressionado do primário | 11,20:1 com branco |
| `--jd-sobre-primaria` | `#FFFFFF` | Texto sobre a primária | — |
| `--jd-fundo` | `#F6F7F9` | Fundo da página | — |
| `--jd-superficie` | `#FFFFFF` | Cartões, tabelas, formulários, diálogos | — |
| `--jd-texto` | `#1A1D23` | Texto principal | 15,75:1 com o fundo |
| `--jd-texto-secundario` | `#4A5160` | Rótulos, metadados, legendas | 7,43:1 com o fundo |
| `--jd-borda` | `#7A8394` | Borda de campo, divisórias com função | 3,82:1 com branco |
| `--jd-divisoria` | `#E2E5EA` | Divisórias decorativas, sem função de componente | decorativa |
| `--jd-foco` | `#1F4E8C` | Anel de foco de 2 px com 2 px de afastamento | 7,75:1 com o fundo |
| `--jd-erro` | `#B3261E` | Texto e ícone de erro, botão destrutivo | 6,54:1 com branco |
| `--jd-sucesso` | `#1E7A46` | Confirmação | 5,35:1 com branco |

### Cores de estado (badges): texto escuro sobre fundo claro

| Família | Texto | Fundo | Contraste | Significado |
|---|---|---|---|---|
| **Neutro** | `#424854` | `#ECEEF1` | 7,90:1 | Não começou / inativo / encerrado |
| **Informação** | `#1B4F91` | `#E4EEFB` | 6,96:1 | Em curso / agendado |
| **Sucesso** | `#13653A` | `#E3F4EA` | 6,23:1 | Concluído / pago / realizado |
| **Alerta** | `#7A4B00` | `#FFF1D6` | 6,64:1 | Requer atenção / suspenso / refazer |
| **Erro** | `#A1201A` | `#FDE7E6` | 6,49:1 | Atrasado / vencido / bloqueado |

### Tema escuro (desejável no `doc-mvp`, previsto nos tokens)

| Token | Valor | Contraste com `#14171C` |
|---|---|---|
| Fundo | `#14171C` | — |
| Texto | `#E6E8EC` | 14,64:1 |
| Texto secundário | `#A9B0BC` | 8,23:1 |
| Primária | `#9EC2FF` | 9,93:1 |
| Borda | `#6B7380` | 3,75:1 |

### Séries do financeiro (gráficos e marcadores)

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--jd-serie-receita` | `#2370CD` (azul) | `#338CED` | Barras, legenda e marcador de Receitas |
| `--jd-serie-despesa` | `#E0661F` (laranja) | `#E76624` | Barras, legenda e marcador de Despesas |

O par marca **identidade** (receita x despesa), não bom x ruim: despesa paga é o normal do escritório e não pede alarme. Validado com o script de paleta da skill dataviz nos dois temas: separação para daltonismo ΔE 25,9 (mínimo 8), visão normal ΔE 33,6 e contraste ≥ 3:1 com a superfície. O par anterior (verde `#1E7A46` x vermelho `#A1201A`) reprovava: ΔE 5,9 para deuteranopia, e no tema escuro o rosa `#F6C4C1` lia como cinza. Os números (totais e listas) ficam em `--jd-texto`; a cor da série vai num marcador de 10 px ao lado do rótulo.

O tema segue `prefers-color-scheme` e pode ser trocado em "Meu perfil". A escolha é guardada no `localStorage`.

**Regras de uso:**

- **A cor nunca é o único sinal.** Todo badge tem texto, e os de erro e alerta também têm ícone (WCAG 1.4.1).
- **Uma ação primária (cor cheia) por área.** Ações secundárias usam botão contornado e as terciárias usam botão de texto (Von Restorff).
- **O vermelho é reservado** a erro, atraso, valor negativo e ação destrutiva. No financeiro, valor negativo (saldo do mês, saldo final, projetado, resultado) usa `--jd-erro-texto` com o sinal "−" e, nos totais, o ícone `warning`; receitas e despesas nunca usam verde ou vermelho. Prioridade "Alta" usa vermelho **com** ícone e texto, nunca sozinho (guia de interface do `doc-mvp`).

## 2. Tipografia

Uma família sem serifa: **Inter** (variável, boa legibilidade de números tabulares, que importa em valores, CNJ e datas). Alternativa: `system-ui`. Ela é carregada uma vez, no `index.html`.

| Papel | Tamanho / altura de linha | Peso | Uso |
|---|---|---|---|
| Título de página (`h1`) | 24 / 32 px | 600 | Um por tela |
| Título de seção (`h2`) | 18 / 26 px | 600 | Grupos de formulário, blocos do painel |
| Corpo | 16 / 24 px | 400 | Texto, campos, células |
| Rótulo / apoio | 14 / 20 px | 500 | Rótulos, cabeçalho de tabela, badges |
| Legenda | 12 / 16 px | 400 | Metadados ("cadastrado em …"); **nunca** para conteúdo essencial |

- **Números em tabelas** usam `font-variant-numeric: tabular-nums` e ficam **alinhados à direita** (valores) ou à esquerda (CNJ, CPF).
- **Títulos usam caixa de sentença** ("Novo cliente", não "NOVO CLIENTE"). Caixa alta dificulta a leitura e soa como grito.
- **Tamanho de fonte em `rem`**, para respeitar o tamanho que a pessoa configurou no navegador (WCAG 1.4.4).

## 3. Espaçamento, forma, elevação e movimento

| Token | Valores |
|---|---|
| Espaçamento (base 4 px) | 4 · 8 · 12 · 16 · 24 · 32 · 48 |
| Raio | 4 px (campos, badges) · 8 px (cartões, diálogos) · 999 px (chips) |
| Elevação | 0 (página) · 1 (cartão) · 3 (menu, *popover*) · 4 (diálogo) |
| Largura de conteúdo | A área de conteúdo não tem largura máxima. Formulários de cadastro e edição: máx. 720 px numa coluna · Fichas de detalhe: máx. 960 px · Listas e telas de consulta e configuração (Clientes, Processos, Financeiro, Agenda, Atividades, Notificações, Escritório, Usuários, Grupos e permissões, Equipes, Categorias e centros de custo, Auditoria): largura total |
| Densidade | Padrão `0`; tabelas com opção "compacta" (`-2`) lembrada por usuário (para a Carla) |
| Movimento | 150 ms (hover/foco) · 250 ms (painéis, gaveta). Com `prefers-reduced-motion: reduce`, só troca de opacidade |

**Proximidade (Gestalt):** rótulo a 4 px do seu campo, campos a 16 px entre si e grupos a 32 px. O espaço em branco é o que agrupa, sem precisar de caixas e linhas a mais.

## 4. Componentes

| Necessidade | Componente | Regras de uso |
|---|---|---|
| Ação | `mat-button` (variantes *filled*, *outlined*, *text*) | Verbo + objeto: "Cadastrar cliente", "Registrar pagamento". Alvo mínimo de 44 × 44 px |
| Campo | `mat-form-field` *outlined* | Rótulo sempre visível (o *placeholder* não substitui o rótulo); dica abaixo; erro no lugar da dica |
| Escolha entre 2 a 5 opções | `mat-button-toggle` ou `mat-radio-group` | PF/PJ, polo da parte, forma de pagamento |
| Escolha entre muitas opções | `mat-select`; com busca, `mat-autocomplete` | UF, cliente, processo, responsável (autocomplete que busca na API) |
| Data | `mat-datepicker` com digitação livre | Aceita "05/12/2026" digitado; botão "Hoje" quando fizer sentido |
| Lista de dados | `mat-table` + `mat-paginator` + `mat-sort` | Ver [04 §3](04-padroes-de-interacao.md#3-listas) |
| Navegação local | `mat-tab-nav-bar` (com rota) | A aba fica na URL |
| Status | **`jd-badge`** (componente próprio, fino, sobre `mat-chip`) | Texto + cor da família + ícone opcional |
| Confirmação destrutiva | `mat-dialog` | Ver [04 §4](04-padroes-de-interacao.md#4-ações-destrutivas-e-reversão) |
| Retorno de sucesso | `mat-snack-bar` | 4 s, com "Desfazer" quando possível; `aria-live="polite"` |
| Erro de página | **`jd-estado`** (vazio, erro, sem permissão) | Ícone + título + explicação + ação |
| Carregando lista | *Skeleton* de linhas | Spinner só em ações de botão |
| Linha do tempo | **`jd-linha-tempo`** (lista semântica `<ol>`) | Movimentações e histórico da atividade |
| Quadro de atividades | `cdk-drag-drop` + menu de ação por cartão | Arrastar é atalho; a ação existe também no menu (WCAG 2.5.7) |
| Indicador do painel | `mat-card` clicável | Número + rótulo + contexto + link para a lista filtrada |

## 5. Badges de status: mapa completo

Cada status que a API devolve tem rótulo, família de cor e ícone fixos. **O mesmo status tem a mesma aparência em qualquer tela** (consistência).

| Entidade | Status (API) | Rótulo | Família | Ícone |
|---|---|---|---|---|
| Atividade | `A_FAZER` | A fazer | Neutro | — |
| | `EM_ANDAMENTO` | Em andamento | Informação | `play_arrow` |
| | `REFAZER` | Refazer | Alerta | `replay` |
| | `BLOQUEADA` | Bloqueada | Erro | `block` |
| | `CONCLUIDA` | Concluída | Sucesso | `check` |
| | `CANCELADA` | Cancelada | Neutro | `close` |
| Prioridade | `ALTA` / `MEDIA` / `BAIXA` | Alta / Média / Baixa | Erro / Alerta / Neutro | `keyboard_double_arrow_up` / `drag_handle` / `keyboard_double_arrow_down` |
| Processo | `ATIVO` / `SUSPENSO` / `DESATIVADO` | Ativo / Suspenso / Desativado | Sucesso / Alerta / Neutro | — / `pause` / `archive` |
| Prazo | `PENDENTE` (+ vencido, calculado) | Pendente · **Vencido** | Informação · Erro | — · `warning` |
| | `CUMPRIDO` / `CANCELADO` | Cumprido / Cancelado | Sucesso / Neutro | `check` / `close` |
| Audiência | `AGENDADA` / `REALIZADA` / `CANCELADA` | Agendada / Realizada / Cancelada | Informação / Sucesso / Neutro | `event` / `check` / `close` |
| Conta | `ABERTA` / `ATRASADA` / `PAGA` / `CANCELADA` | Aberta / Atrasada / Paga / Cancelada | Informação / Erro / Sucesso / Neutro | — / `warning` / `check` / `close` |
| Contrato | `VIGENTE` (+ `vencido`) / `ENCERRADO` / `CANCELADO` | Vigente · **Vencido** / Encerrado / Cancelado | Sucesso · Alerta / Neutro / Neutro | — · `schedule` / — / `close` |
| Cliente, usuário | `ativo: true/false` | Ativo / Desativado | Sucesso / Neutro | — / `archive` |
| Backup/exportação | `PENDENTE` / `EM_ANDAMENTO` / `CONCLUIDA` / `FALHOU` / `EXPIRADA` | Na fila / Gerando… / Pronto / Falhou / Expirado | Neutro / Informação / Sucesso / Erro / Neutro | — / spinner / `download` / `error` / — |

## 6. Formatos brasileiros

Os formatos seguem o guia de interface do `doc-mvp`. O Angular já está com `LOCALE_ID = 'pt-BR'` e moeda `BRL`.

| Dado | Exibição | Entrada (tolerante, Lei de Postel) | Enviado à API |
|---|---|---|---|
| Data | `05/12/2026` (`date: 'dd/MM/yyyy'`) | Digitação com máscara ou calendário | `2026-12-05` |
| Data e hora (audiência) | `05/12/2026 14:30` | Data + hora separadas | ISO 8601 com fuso (`2026-12-05T14:30:00-03:00`) |
| Relativa (prazos) | "vence amanhã", "venceu há 3 dias" + data no `title` | — | — |
| Moeda | `R$ 1.234,56` (`currency`) | "1234,56", "1.234,56", "R$ 1234" | `1234.56` |
| CPF / CNPJ | `000.000.000-00` / `00.000.000/0000-00` (CNPJ alfanumérico aceito) | Com ou sem pontuação | Como digitado (a API normaliza) |
| Número CNJ | `NNNNNNN-DD.AAAA.J.TR.OOOO` | Com ou sem pontuação; máscara aplicada ao sair do campo | Como digitado |
| Telefone | `(71) 99999-0000` | Qualquer formato com DDD | Como digitado (a API ignora a pontuação) |
| CEP | `40000-000` | Com ou sem traço | Como digitado |
| Tamanho de arquivo | `2,4 MB` | — | — |
