# 05 – Especificação das telas

Cada arquivo descreve uma área do sistema no mesmo formato: **objetivo e persona → hipótese → API → estrutura → campos → estados → microcopy → acessibilidade → como validar**. Os padrões gerais (formulário, lista, exclusão, erros) estão em [04](../04-padroes-de-interacao.md) e não se repetem aqui; cada tela só registra o que tem de **próprio**.

| Área | Arquivo | Personas principais |
|---|---|---|
| Entrar e criar conta | [autenticacao.md](autenticacao.md) | Helena (1º acesso), todos |
| Painel e agenda | [painel.md](painel.md) | Helena, Carla, Lucas |
| Clientes | [clientes.md](clientes.md) | Rafael, Helena |
| Processos (envolvidos, movimentações, prazos, audiências) | [processos.md](processos.md) | Rafael |
| Atividades (minhas, fila, quadro, detalhe) | [atividades.md](atividades.md) | Lucas, Rafael |
| Financeiro | [financeiro.md](financeiro.md) | Carla, Helena |
| Configurações (escritório, usuários, grupos, equipes, auditoria, dados) | [configuracoes.md](configuracoes.md) | Helena |
| Notificações e meu perfil | [notificacoes-e-perfil.md](notificacoes-e-perfil.md) | Todos |

## Prioridade de construção

A situação de cada tela (criada ou a criar), com rota, permissão e endpoints, está no [inventário de telas](../10-inventario-de-telas.md).

A ordem segue o fluxo de ativação ([01 §3](../01-estrategia-e-usuarios.md#3-jornada-principal-ativação)) e o roadmap do backend:

1. **Fundação:** layout (cabeçalho, menu, trilha), tratamento de erros, sessão, *guards* de permissão, `jd-badge`, `jd-estado`.
2. **Ativação:** criar conta → entrar → painel com primeiros passos → clientes → processos → atividades.
3. **Rotina:** minhas atividades, quadro, prazos e audiências, notificações.
4. **Financeiro:** honorários → contas a receber → pagamentos → contas a pagar → caixa → contratos/parcelamentos → relatórios.
5. **Administração:** usuários, grupos e permissões, equipes, escritório, auditoria, backup e exportação.
