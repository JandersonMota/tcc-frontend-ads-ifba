# Documentação de UX/UI do frontend – Juridora

> **Escopo:** MVP (TCC) · **Status:** v1.1 (todas as telas construídas) · **Atualizado em:** 17/12/2026
> **Base:** API do backend (`tcc-backend-ads-ifba`, especificação em `openapi/juridora-api.json`) e documentação do MVP (`doc-mvp/03-ux-e-design`, `10-seguranca-e-conformidade/matriz-de-permissoes.md`).

Esta pasta descreve **como o Juridora deve se comportar diante das pessoas que o usam**. Ela não repete o que o backend já garante. Parte das regras, estados e erros que a API expõe e define como a interface os torna **visíveis, previsíveis e fáceis de corrigir**.

Cada decisão cita o princípio que a sustenta, para ser defensável na banca e discutível no time. São eles: Norman (*O Design do Dia a Dia*), Krug (*Não Me Faça Pensar*), Shneiderman (*Designing the User Interface*), heurísticas de Nielsen, Lean UX (Gothelf), HEART (Google) e WCAG 2.2.

## Como ler

| Documento | Responde | Para quem |
|---|---|---|
| [01 – Estratégia e usuários](01-estrategia-e-usuarios.md) | Para quem é, que problema resolve, como saberemos que deu certo | Todos; base da banca |
| [02 – Arquitetura da informação](02-arquitetura-da-informacao.md) | Como o conteúdo se organiza, se nomeia e se encontra | Design e desenvolvimento |
| [03 – Design system](03-design-system.md) | Tokens, componentes, status visuais | Design e desenvolvimento |
| [04 – Padrões de interação](04-padroes-de-interacao.md) | Formulários, listas, ações destrutivas, transições de status, erros, sessão, permissões | Desenvolvimento |
| [05 – Telas](05-telas/README.md) | Especificação de cada tela: objetivo, estrutura, estados, microcopy | Desenvolvimento e testes |
| [06 – Acessibilidade](06-acessibilidade.md) | WCAG 2.2 AA aplicado ao Juridora | Desenvolvimento e testes |
| [07 – Conteúdo e microcopy](07-conteudo-e-microcopy.md) | Voz, rótulos dos valores da API, catálogo de mensagens de erro | Todos |
| [08 – Validação e métricas](08-validacao-e-metricas.md) | Hipóteses, testes de usabilidade, métricas HEART e SUS | Produto e banca |
| [09 – Implementação no Angular](09-implementacao-angular.md) | Como os padrões viram código (estrutura de pastas, sessão, guards, interceptor, peças compartilhadas, testes) | Desenvolvimento |
| [10 – Inventário de telas](10-inventario-de-telas.md) | Todas as telas, criadas e a criar: rota, permissão, endpoints, estados, situação e ordem de construção | Desenvolvimento e acompanhamento |

## Os cinco princípios do Juridora

1. **Uma ação principal por tela.** Quem abre uma tela sabe em um segundo o que fazer ali (Krug: autoevidente; Von Restorff).
2. **Pedir só o que a API exige.** O mínimo para salvar é obrigatório, e o resto é opcional e editável depois. O backend define esse mínimo: cliente exige 4 campos, processo exige 1 (Shneiderman, regra 8; Lei de Tesler).
3. **Estado sempre visível.** Status, prazos, saldo e permissões aparecem como texto e cor, nunca só como cor (Nielsen 1; WCAG 1.4.1).
4. **Erro é responsabilidade do design.** Prevenir com restrições, explicar em linguagem do escritório e permitir corrigir sem perder o que foi digitado (Norman; Nielsen 5 e 9).
5. **Desativar antes de excluir.** O sistema protege o histórico jurídico e financeiro. A ação segura é a mais visível e a irreversível fica um passo atrás (Shneiderman, regra 6).

## Rastreabilidade

| Origem | Onde aparece aqui |
|---|---|
| Personas P1–P4 (`doc-mvp/03-ux-e-design/personas.md`) | 01, 05 |
| Matriz de permissões (30 permissões em 8 áreas, 5 grupos padrão; catálogo em `compartilhado/permissoes.ts`, igual ao `Permissao.java`) | 02 §4, 04 §8, 05 |
| Regras de negócio RN09 (limites do plano), RN10, RN12, RN13 | 04 §9, 05/clientes, 05/processos |
| Erros RFC 9457 (`/problemas/*`, campo `campos`) | 04 §6, 07 §4 |
| JWT de 15 min com renovação deslizante e sessão de até 12 h (ADR-018) | 04 §7 |
| Máquinas de estado (atividade, prazo, audiência, conta, contrato, processo) | 03 §5, 04 §5 |
