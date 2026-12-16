# Configurações

**Persona:** Helena (Proprietária). Ela usa essas telas pouco, mas os erros aqui são caros: dar acesso ao financeiro para quem não deveria, perder o acesso de alguém ou expor dados. Por isso o foco é **prevenção de erro e consequência explicada antes da ação** (Nielsen 5; Shneiderman, regra 5).

## 1. Escritório

**API:** `GET /api/escritorio` (nome, plano, situação, limites) e `PUT` com o nome (só o proprietário).

```
Escritório
Nome do escritório  [Silva & Associados      ]  [Salvar]

Plano Free
Usuários ativos     ██████████░░░░░░  2 de 2   Limite atingido
Clientes            ████████████░░░░  42 de 50
Processos           ███░░░░░░░░░░░░░  12 de 50
Documentos          █░░░░░░░░░░░░░░░  85 MB de 1 GB
Ao atingir um limite, só o cadastro de novos itens é bloqueado.
Consultar, editar, desativar e exportar continuam liberados.
```

- **Barras com texto ao lado** (o número é a informação; a barra é apoio visual). As barras usam `role="meter"` com `aria-valuenow`, `aria-valuemax` e um rótulo.
- **Sem botão de upgrade** (não existe no MVP), conforme a ética em [01 §6](../01-estrategia-e-usuarios.md#6-ética).

## 2. Usuários (HU08, HU30)

**API:** `/api/usuarios` (listar, cadastrar com `grupoId`, editar nome e e-mail, trocar grupo, desativar, reativar) e `/api/usuarios/{id}/permissoes`.

| Elemento | Decisão |
|---|---|
| Lista | Nome, e-mail, grupo (badge), situação. O proprietário aparece com o selo "Proprietário" e **sem** as ações de desativar e trocar grupo (422 `proprietario-nao-desativavel`, `grupo-reservado-ao-proprietario` → as ações nem aparecem). Na própria ficha também não: ninguém troca o próprio grupo nem se desativa (422 `auto-troca-de-grupo`, `auto-desativacao`) |
| Novo usuário | Nome, e-mail, senha inicial (com [Gerar senha] e [Copiar]) e grupo. **O grupo vem acompanhado do resumo do que ele permite**, ao lado do select: "Estagiário: vê clientes e processos, cria e edita atividades; não vê o financeiro." Responde à dúvida da jornada da Helena: "Quem pode ver o financeiro?" |
| Limite de usuários (2 ativos) | Com o limite atingido, a faixa explica: "Para cadastrar outro usuário, desative um dos atuais." Desativar libera vaga |
| Desativar | Exige `USUARIO_DESATIVAR` (que também reativa). Snack-bar com [Desfazer]. A dica explica: "A pessoa perde o acesso na hora. As atividades dela continuam atribuídas a ela." |
| Trocar grupo | Exige `USUARIO_GRUPO_TROCAR`. Diálogo que mostra **o que muda**: "Lucas vai **ganhar**: criar processos. Vai **perder**: —. Vale no próximo login dele." |
| Permissões individuais (HU30) | Aba "Permissões" na ficha do usuário: tabela de recursos × ações em três estados por célula: **Do grupo** (marcado e esmaecido) · **Concedida** (+) · **Revogada** (−). Uma legenda explica os três. O resultado final (`efetivas`) aparece numa coluna à direita. Exige `USUARIO_PERMISSOES_CONFIGURAR`; a aba mostra só as áreas e ações que quem configura tem; as outras não aparecem e não mudam ao salvar. O proprietário não tem essa aba (422 `permissoes-do-proprietario`), e ninguém a vê na própria ficha (422 `auto-alteracao-de-permissoes`) |

## 3. Grupos e permissões (HU09)

**API:** `/api/grupos` (detalhar, criar, renomear, `PUT /{id}/permissoes` substituindo o conjunto, excluir) e `GET /api/permissoes` (catálogo), com `USUARIO_PERMISSOES_CONFIGURAR` ("Grupos e permissões" em Usuários › Outras). Essa permissão vem do grupo ou de uma concessão individual; o proprietário a tem sempre. Quem tem só `USUARIO_GRUPO_TROCAR` vê a lista dos grupos, somente leitura.

```
Grupos                                                    [+ Novo grupo]
Proprietário (padrão, protegido) · Gerente (padrão) · Advogado (padrão) · Estagiário (padrão) · Usuário (padrão) · Secretaria

Grupo: Gerente                                         [Salvar alterações]
┌──────────────┬───────────┬───────┬────────┬─────────┬───────────────────────┐
│ Recurso      │ Ver       │ Criar │ Editar │ Excluir │ Outras                │
├──────────────┼───────────┼───────┼────────┼─────────┼───────────────────────┤
│ Clientes     │    ☑      │  ☑    │   ☑    │   ☐     │                       │
│ Atividades   │    ☑      │  ☑    │   ☑    │   ☐     │ ☑ Delegar             │
│ Financeiro   │    ☑      │  ☑    │   ☑    │   ☐     │ ☑ Registrar pagamento │
│ Equipes      │           │  ☑    │   ☑    │   ☑     │ ☑ Definir os membros  │
│ Usuários     │    ☑      │  ☐    │   ☐    │         │ ☐ Trocar o grupo      │
│              │           │       │        │         │ ☐ Desativar           │
│              │           │       │        │         │ ☐ Grupos e permissões │
│ Painel       │    ☑      │       │        │         │                       │
│ Auditoria    │    ☐      │       │        │         │                       │
└──────────────┴───────────┴───────┴────────┴─────────┴───────────────────────┘
Equipes não têm Ver: quem vê as atividades vê as equipes. Em Usuários, Desativar inclui
reativar.
3 alterações não salvas · Afeta 2 usuários, a partir do próximo login.
```

- **Matriz recursos × ações.** É o modelo mental de "quem pode o quê" e reproduz o wireframe do `doc-mvp`. Cada checkbox tem um nome acessível completo ("Financeiro: excluir").
- **Dependências viram restrições:** marcar "Criar", "Editar" ou "Excluir" marca "Ver" automaticamente, e desmarcar "Ver" desmarca as outras, com uma dica explicando ("Para criar, é preciso poder ver"). Isso impede combinações sem sentido.
- **Cada ação na sua coluna.** Equipes e Usuários têm uma permissão por ação (`EQUIPE_CRIAR`, `_EDITAR`, `_EXCLUIR`, `_MEMBROS_DEFINIR`; `USUARIO_CRIAR`, `_EDITAR`, `_GRUPO_TROCAR`, `_DESATIVAR`), como os demais recursos, e "Outras" fica para o que não é ver, criar, editar ou excluir (definir os membros, trocar o grupo, desativar) (Nielsen 4: consistência). Equipes não têm Ver porque ver as equipes vem de `ATIVIDADE_VISUALIZAR`. Usuários não têm Excluir porque usuário nunca é apagado: é desativado, com `USUARIO_DESATIVAR` (que também reativa).
- **Ninguém dá o que não tem.** A matriz mostra só as permissões que quem configura tem: as outras não aparecem (nem desabilitadas, nem com dica), e linhas e colunas sem nenhuma caixa visível somem. O que fica oculto continua como está no grupo ao salvar. A API recusa o resto (403 `sem-permissao`, "Fora do seu alcance: …"). Sem essa regra, quem configura poderia ampliar o próprio acesso por meio de outro grupo.
- **Rodapé com impacto:** quantas alterações estão pendentes e **quantos usuários serão afetados**. Isso transforma uma ação abstrata em consequência concreta.
- **O grupo Proprietário** fica somente leitura, com cadeado e a dica "O grupo do proprietário tem todas as permissões e não pode ser alterado." (422 `grupo-proprietario-protegido`).
- **Excluir grupo com usuários** → [04 §4](../04-padroes-de-interacao.md#4-ações-destrutivas-e-reversão).

## 4. Equipes (HU28)

Lista de equipes com nome, descrição e membros (avatares + contagem). A tela de edição tem nome, descrição e **membros por autocomplete multisseleção** (só usuários ativos). Os botões seguem a permissão de cada ação: [Nova equipe] com `EQUIPE_CRIAR`, editar nome e descrição com `EQUIPE_EDITAR`, definir os membros com `EQUIPE_MEMBROS_DEFINIR` (com só uma das duas, o formulário desabilita o resto) e excluir com `EQUIPE_EXCLUIR`. Sem nenhuma delas, é somente leitura. A dica explica o uso: "Atividades delegadas a uma equipe ficam numa fila que qualquer membro pode assumir."

## 5. Categorias e centros de custo (HU31)

São duas listas simples, com criação e renomeação **inline** (Enter salva, Esc cancela). O tipo da categoria (receita ou despesa) é escolhido na criação, e a dica avisa que "não muda depois". Excluir uma categoria em uso → mensagem com a alternativa de renomear.

## 6. Auditoria (HU12)

**API:** `GET /api/auditoria` (filtros entidade, entidadeId, usuário, ação e período). Só para quem tem `AUDITORIA_VISUALIZAR`.

- **Lista em linguagem natural:** "**Rafael** editou o processo **0001234-91…** · 05/12/2026 14:32".
- **Expandir a linha** mostra um **diff de antes e depois** só com os campos que mudaram, em duas colunas ("Antes" e "Depois"), sem JSON cru.
- **Atalho contextual:** as fichas de cliente, processo e contrato têm o item "Ver histórico de alterações" no menu ⋮, que abre a auditoria já filtrada por `entidade` e `entidadeId`.

## 7. Dados do escritório: backup e exportação (HU35)

**API:** `POST /api/portabilidade/backups`, `POST /exportacoes` (conjuntos + formato JSON/CSV), lista de solicitações e download. O arquivo fica disponível por **7 dias**, com um pedido por vez.

```
Dados do escritório
Exportar dados                                   Fazer backup completo
Escolha o que exportar:                          Um arquivo ZIP com todos os dados
☑ Clientes  ☑ Processos  ☐ Atividades …          e documentos do escritório.
Formato ( CSV — abre no Excel ) ( JSON )         [Fazer backup]
[Exportar]

Pedidos recentes
● Pronto      Backup completo · 05/12 10:02 · 48 MB · expira em 6 dias   [Baixar]
◌ Gerando…    Exportação CSV · Clientes, Processos · pedido há 1 min
✕ Falhou      Exportação JSON · 01/12 · [Tentar de novo]
```

- **O formato é explicado pelo uso** ("CSV: abre no Excel"), não pela sigla.
- **Processo em segundo plano** ([04 §12](../04-padroes-de-interacao.md#12-tempo-de-resposta-e-carregamento)): a lista atualiza o status a cada 5 s enquanto houver pedido "Gerando…".
- **Pedido em andamento** (409 `portabilidade-em-andamento`): os botões ficam desabilitados com a explicação "Aguarde o pedido atual terminar."
- **A expiração fica visível** ("expira em 6 dias"). Arquivo expirado → [Pedir de novo].
