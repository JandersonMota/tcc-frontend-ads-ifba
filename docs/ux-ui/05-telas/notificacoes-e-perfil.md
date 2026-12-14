# Notificações e meu perfil

## 1. Notificações (HU34)

**API:** `GET /api/notificacoes?lida=`, `GET /contagem`, `POST /{id}/marcar-como-lida`, `POST /marcar-todas-como-lidas` e `DELETE /{id}`.

### Os 6 tipos e o destino de cada um

| Tipo (API) | Texto | Ao clicar, abre |
|---|---|---|
| `ATIVIDADE_DELEGADA` | "**Rafael** delegou a você **Protocolar contestação**." | Detalhe da atividade |
| `ATIVIDADE_NA_FILA_DA_EQUIPE` | "Nova atividade na fila da equipe **Trabalhista**: **Recurso ordinário**." | Detalhe da atividade, com [Assumir] em destaque |
| `ATIVIDADE_COMENTADA` | "**Helena** comentou em **Protocolar contestação**." | Detalhe da atividade › aba Comentários, rolada até o comentário |
| `PRAZO_ATRIBUIDO` | "Prazo atribuído a você: **Contestação**, vence em 09/12." | Ficha do processo › aba Prazos e audiências |
| `AUDIENCIA_ATRIBUIDA` | "Audiência atribuída a você: **Conciliação**, 10/12 às 14:30." | Idem |
| `AUDIENCIA_REDESIGNADA` | "A audiência **Conciliação** mudou para 12/12 às 09:00." | Idem |

O texto vem de `mensagem` (API). A tabela acima é o padrão esperado de redação, e o frontend só acrescenta ícone por tipo e o tempo relativo ("há 5 min").

### Central (`/notificacoes`)

- **Filtro "Não lidas | Todas".** As não lidas aparecem com marcador ● e texto em negrito, e o marcador tem rótulo acessível "não lida".
- **Agrupadas por dia** (Hoje, Ontem, data).
- **Ações:** abrir (marca como lida), "Marcar como lida" e "Excluir" no ⋮, e "Marcar todas como lidas" no topo.
- **Vazio:** "Você está em dia. As notificações aparecem quando alguém delega, comenta ou agenda algo para você."
- **Rodapé:** "Notificações lidas são apagadas depois de 90 dias."

## 2. Meu perfil

**API:** `GET /api/perfil` (nome, e-mail, permissões efetivas, `proprietario`). O detalhe por origem (do grupo, concedidas, revogadas) vem de `GET /api/usuarios/{id}/permissoes`, que é **só do proprietário**; por isso a tela usa `perfil.permissoes` para todos.

```
Meu perfil
Helena Silva · helena@silva.adv.br · Proprietária · Silva & Associados

O que você pode fazer no Juridora
Clientes      ver · cadastrar · editar · excluir
Processos     ver · cadastrar · editar · excluir
Atividades    ver · criar · editar · excluir · delegar
Financeiro    ver · registrar · editar · excluir · registrar pagamentos
…
Alterações de permissão valem a partir do próximo login.

Preferências
Tema          ( Automático ) ( Claro ) ( Escuro )
Tabelas       ( Confortável ) ( Compacta )
Atalhos de teclado  ( Ligados ) ( Desligados )
Teclas como / e n agem sozinhas fora dos campos. Desligue se usar comando de voz. [Ver atalhos]

[Sair do Juridora]
```

- **Permissões em linguagem natural,** não em códigos (`CLIENTE_CRIAR` → "cadastrar"). Responde "por que não consigo X?" sem precisar de suporte (Nielsen 10: ajuda e documentação no ponto de uso).
- **As preferências** são locais (`localStorage`), por navegador, e se aplicam na hora (sem botão salvar). Mudanças pequenas e reversíveis dispensam confirmação.
- **Atalhos de teclado** começam ligados. Desligados, nenhuma tecla única age e as dicas de atalho somem (WCAG 2.1.4, [06 §3](../06-acessibilidade.md#3-atalhos-de-teclado-para-usuários-frequentes)). [Ver atalhos] abre a mesma lista do `?`.
- **Editar o próprio nome e e-mail:** pela API atual, só quem tem `USUARIO_GERENCIAR` consegue. Para os demais, o perfil é somente leitura, com a dica "Para alterar seus dados, fale com o proprietário do escritório."
