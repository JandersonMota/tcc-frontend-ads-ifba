# 06 – Acessibilidade

**Meta: WCAG 2.2 nível AA.** O `doc-mvp` cita a 2.1; a 2.2 a inclui e acrescenta critérios relevantes para o Juridora, como foco não encoberto, alternativa a arrastar, alvo mínimo e autenticação acessível. No Brasil, a Lei Brasileira de Inclusão (Lei 13.146/2015) reforça a obrigação.

Acessibilidade aqui não é público de nicho. Advogados trabalham horas lendo telas (fadiga visual), muitos têm mais de 40 anos (presbiopia), usam o sistema no celular sob sol no fórum e preferem atalhos de teclado em tarefas repetitivas.

## 1. Checklist por critério

| Critério WCAG | Como o Juridora atende | Onde |
|---|---|---|
| 1.1.1 Conteúdo não textual | Ícones decorativos com `aria-hidden="true"`; ícones que são botões com `aria-label` ("Ações para Ana Souza") | Todos os ícones |
| 1.3.1 Informação e relações | HTML semântico: `<nav>`, `<main>`, `<h1>`–`<h3>` em ordem, `<table>` com `<th scope>`, `<fieldset>/<legend>` em grupos de rádio, `<ol>` em linhas do tempo | Layout, listas, formulários |
| 1.3.5 Propósito da entrada | `autocomplete` em nome, e-mail, senha, organização, telefone, CEP e endereço | Formulários |
| 1.4.1 Uso de cor | Todo status tem texto; erro e alerta têm ícone; gráficos têm padrão (tracejado) e tabela equivalente | Badges, relatórios |
| 1.4.3 / 1.4.11 Contraste | Paleta validada: texto ≥ 4,5:1 e bordas ≥ 3:1, nos dois temas ([03 §1](03-design-system.md#1-tokens-de-cor)) | Global |
| 1.4.4 / 1.4.10 Redimensionar e refluir | Fonte em `rem`; layout funciona com zoom de 200% e em 320 px de largura sem rolagem horizontal (tabelas viram cartões no celular) | Global |
| 1.4.13 Conteúdo em hover/foco | *Tooltips* do Material: aparecem no foco, podem ser dispensados com Esc e não somem ao passar o mouse sobre eles | Dicas |
| 2.1.1 Teclado | Tudo operável por teclado, inclusive o quadro (menu de ações), o menu do usuário e o upload | Global |
| 2.1.4 Atalhos de teclado | Os atalhos de uma letra só valem fora de campos de texto e podem ser desligados no perfil | §3 |
| 2.2.1 Tempo ajustável | Sessão renovada automaticamente enquanto há uso; sem uso, aviso 2 min antes com [Continuar conectado]; rascunho preservado e volta à mesma rota depois do login ([04 §7](04-padroes-de-interacao.md#7-sessão-e-autenticação)) | Sessão |
| 2.4.1 Pular blocos | Link "Pular para o conteúdo" como primeiro foco da página | Layout |
| 2.4.2 Título da página | `Página · Seção · Juridora`, atualizado a cada rota (`TitleStrategy`) | Rotas |
| 2.4.3 Ordem do foco | Segue a ordem visual; diálogos prendem o foco e o devolvem ao elemento que os abriu | Diálogos |
| 2.4.7 / 2.4.11 Foco visível e não encoberto | Anel de 2 px `--jd-foco` com afastamento de 2 px em **todo** elemento interativo (`:focus-visible`); o cabeçalho fixo não cobre o elemento focado (`scroll-padding-top`) | Global |
| 2.5.7 Movimentos de arrastar | Toda ação de arrastar (quadro, upload) tem alternativa por clique | Quadro, documentos |
| 2.5.8 Tamanho do alvo | Mínimo 24 × 24 px; adotamos **44 × 44 px** em botões e itens de lista (uso em celular) | Global |
| 3.1.1 Idioma | `<html lang="pt-BR">` | `index.html` |
| 3.2.2 Na entrada | Mudar um campo nunca envia o formulário nem troca de página. Exceção explícita: filtros de lista, que atualizam a lista e anunciam o novo total | Filtros |
| 3.3.1 / 3.3.3 Identificação e sugestão de erro | Erro em texto, junto ao campo, ligado por `aria-describedby`, dizendo como corrigir | Formulários |
| 3.3.4 Prevenção de erros (financeiro, legal) | Confirmação em exclusões e estornos; prévia do parcelamento; revisão do impacto em permissões | Financeiro, configurações |
| 3.3.7 Entrada redundante | Sem "confirme a senha" nem "confirme o e-mail"; dados de um passo reaproveitados no seguinte (cliente do processo na atividade) | Cadastro, atividades |
| 3.3.8 Autenticação acessível | Login aceita colar e gerenciador de senhas; sem CAPTCHA cognitivo | Login |
| 4.1.3 Mensagens de status | Snack-bars e contadores em região `aria-live="polite"`; erros de envio em `role="alert"` | Global |

## 2. Padrões ARIA usados

| Componente | Padrão |
|---|---|
| Menu do usuário | `button[aria-haspopup="menu"][aria-expanded]` + `role="menu"` (`mat-menu` já faz) |
| Abas da ficha | `mat-tab-nav-bar` com `role="tablist"`/`tab` e `aria-current="page"` |
| Badge de status | Texto visível; sem `role` extra (é texto) |
| Contador do sino | `aria-label="Notificações, 3 não lidas"` no botão |
| Barra de uso do plano | `role="meter"` com `aria-valuemin`, `aria-valuemax`, `aria-valuenow` e `aria-valuetext="42 de 50 clientes"` |
| Linha do tempo | `<ol>` com `<time datetime>` |
| Diálogo destrutivo | `mat-dialog` com `role="alertdialog"`, foco inicial em Cancelar |
| *Skeleton* | `aria-busy="true"` na região e texto oculto "Carregando clientes…" |

## 3. Atalhos de teclado (para usuários frequentes)

São opcionais, aparecem em "?" (diálogo de atalhos) e nunca são o único caminho (Shneiderman, regra 2: atalhos para experientes).

- **Descoberta junto da ação:** a busca mostra <kbd>/</kbd>, os botões "Novo…" têm o tooltip "Atalho: N" e `aria-keyshortcuts`, e o item do menu da conta mostra <kbd>?</kbd>. As dicas somem em telas sem teclado físico (`hover: none`), e o item do menu some abaixo de 600 px.
- **Desligar:** Meu perfil → Preferências → Atalhos de teclado (Ligados/Desligados), com o link "Ver atalhos". Desligados, nenhuma tecla única age e as dicas somem.

| Atalho | Ação |
|---|---|
| `/` | Foco na busca global |
| `g` + `p` / `c` / `a` / `f` | Ir para Painel / Clientes / Atividades / Financeiro |
| `n` | "Novo …" da lista atual (se houver permissão) |
| `?` | Mostrar atalhos |
| `Esc` | Fechar janela |

## 4. Como testar

1. **Automático no CI:** `axe-core` nos testes de componente das telas principais (zero violações *serious* ou *critical*).
2. **Lighthouse (acessibilidade ≥ 95)** no login, no painel, na lista de clientes e no cadastro de cliente.
3. **Manual, só teclado:** percorrer as tarefas do roteiro de teste ([08](08-validacao-e-metricas.md)) sem mouse.
4. **Leitor de tela:** NVDA + Firefox/Chrome (Windows, ambiente de desenvolvimento do projeto) no cadastro de cliente e em "Minhas atividades".
5. **Zoom de 200% e 320 px:** em todas as telas antes de cada entrega.
