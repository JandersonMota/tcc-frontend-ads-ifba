# 04 – Padrões de interação

Padrões que se repetem em todas as telas. Uma tela nova **compõe** estes padrões, sem inventar outros (Shneiderman, regra 1: consistência).

## 1. Estrutura de toda tela

```
┌───────────────────────────────────────────────────────────────────────┐
│ Juridora · Silva & Associados   [🔍 Buscar cliente ou processo]  🔔3  Helena ▾ │
├──────────────┬────────────────────────────────────────────────────────┤
│ ▣ Painel     │ Processos › 0001234-91.2026.8.05.0001          ← trilha │
│ ◉ Clientes   │ ┌────────────────────────────────────────────────────┐ │
│ ◉ Processos  │ │ Título da página (h1)          [Ação primária]     │ │
│ ◉ Atividades │ │ Contexto curto: status, metadados                  │ │
│ ◉ Financeiro │ ├────────────────────────────────────────────────────┤ │
│ ──────────── │ │ Conteúdo                                           │ │
│ ⚙ Config.    │ └────────────────────────────────────────────────────┘ │
└──────────────┴────────────────────────────────────────────────────────┘
```

- **O título da página é o objeto, não a função:** "Ana Souza", e não "Visualizar cliente". Em listas, o título é o plural do objeto ("Clientes").
- **A ação primária fica no canto superior direito**, onde o olho termina o escaneamento em Z e onde o usuário já a procura em outros sistemas (Lei de Jakob).
- **O `<title>` do navegador segue o padrão** `Página · Juridora` (ex.: `Ana Souza · Clientes · Juridora`), para quem usa várias abas e para o leitor de tela.

## 2. Formulários

Regras gerais (Krug; Shneiderman; padrões de formulário da skill):

1. **Duas colunas** nas telas de cadastro e edição a partir de 960 px de janela, e uma coluna abaixo disso (classe `duas-colunas`). Pares relacionados ficam lado a lado; textos longos, grupos de opções e ações ocupam a linha inteira (classe `inteira`). A ordem de leitura e do Tab é da esquerda para a direita, linha a linha. Login, criar conta, diálogos e o registro de movimentação seguem em uma coluna, com pares curtos na mesma linha.
2. **Obrigatórios = os `required` da API**, nem mais, nem menos. O rótulo dos **opcionais** leva "(opcional)": como a maioria dos campos é opcional, marcar a minoria evita poluição.
3. **Campos opcionais recolhidos** num painel expansível com título claro ("Mais dados do cliente: qualificação e endereço"), aberto automaticamente na edição se já tiver dados (divulgação progressiva).
4. **Validação ao sair do campo**, não durante a digitação. A mensagem fica abaixo do campo e diz como corrigir: "CPF inválido: confira os 11 dígitos." O campo recebe `aria-invalid="true"` e `aria-describedby` apontando para a mensagem.
5. **Botão de envio sempre habilitado.** Ao clicar com erros, o foco vai para o **primeiro campo inválido** e aparece um resumo no topo ("2 campos precisam de atenção"). Botão desabilitado sem explicação é um golfo de execução (Norman).
6. **Durante o envio:** o botão mostra o spinner e o texto "Salvando…" e fica bloqueado, o que evita envio duplicado (Norman: feedback).
7. **Erro do servidor (400 `dados-invalidos`):** cada item de `campos` vai para o campo correspondente e **nada do que foi digitado se perde**.
8. **Sair com alterações não salvas** abre o diálogo "Descartar alterações?" com os botões [Continuar editando] e [Descartar]. Usa um `CanDeactivate` no Angular.
9. **Depois de salvar:** a tela vai para a **ficha do objeto criado** e mostra um snack-bar ("Cliente cadastrado."). Isso fecha o diálogo (Shneiderman, regra 4) e mostra onde o registro foi parar (Norman: modelo conceitual). Para cadastros em série, há o botão secundário "Salvar e cadastrar outro".
10. **Edição = mesma tela do cadastro**, já preenchida. A API substitui o registro inteiro (`PUT`), então o formulário sempre envia todos os campos que carregou.

### Entrada específica

| Campo | Comportamento |
|---|---|
| CPF/CNPJ | Máscara pelo tipo (PF/PJ). Os dígitos verificadores são conferidos no cliente ao sair do campo, e a confirmação final vem da API (409 `documento-ja-cadastrado` → "Já existe um cliente com este CPF. [Abrir cadastro]") |
| CEP | Ao completar 8 dígitos, busca o endereço (ViaCEP) e preenche logradouro, bairro, cidade e UF, **sem bloquear a edição**. Se falhar, mostra uma mensagem discreta: "Não encontramos este CEP; preencha o endereço." |
| Telefones | Lista dinâmica de 1 a 5 (limite da API). O primeiro é o principal. Botão "+ Adicionar telefone" some ao chegar em 5 |
| Valor em R$ | `inputmode="decimal"`, aceita vírgula e ponto e formata ao sair do campo |
| Datas que não podem ser futuras | Movimentação, pagamento, distribuição e lançamento: o calendário bloqueia dias futuros e a dica avisa "Não pode ser uma data futura" |
| Seleção de entidade (cliente, processo, responsável) | Autocomplete que consulta a API com `busca`, mostrando nome + documento (cliente), CNJ + classe (processo) ou nome + grupo (usuário). **Só lista ativos** quando a API exige ativo |

## 3. Listas

```
Clientes                                              [+ Novo cliente]
[🔍 Nome, CPF ou CNPJ        ]  Situação [Ativos ▾]
Filtros: (Ativos ×)   Limpar filtros                     87 clientes
┌───────────────────────────┬──────────────────────┬──────────┬───────┐
│ Nome ▲                    │ CPF/CNPJ             │ Situação │       │
├───────────────────────────┼──────────────────────┼──────────┼───────┤
│ Ana Souza                 │ 529.982.247-25       │ ● Ativo  │  ⋮    │
└───────────────────────────┴──────────────────────┴──────────┴───────┘
                                     Itens por página 20 ▾   1–20 de 87  ‹ ›
```

- **A linha inteira é clicável** e abre a ficha, porque o alvo grande segue a Lei de Fitts. As ações por linha ficam num menu `⋮` com rótulo acessível ("Ações para Ana Souza").
- **A primeira coluna é o identificador humano** (nome, CNJ, título), pois o olho escaneia em F.
- **Paginação da API** (`page`, `size`, `totalElements`): 20 por página como padrão, com opções de 10, 20 e 50. O total sempre aparece.
- **Estados obrigatórios** (Krug; `doc-mvp` jornadas §4):

| Estado | O que aparece |
|---|---|
| Carregando (> 300 ms) | 5 linhas *skeleton* (não usar spinner de página inteira) |
| Vazio (nada cadastrado) | Ilustração leve + "Nenhum cliente cadastrado ainda." + [Cadastrar primeiro cliente] (se tiver permissão) |
| Sem resultados (filtro) | "Nenhum cliente encontrado para 'joão'." + [Limpar filtros] |
| Erro | "Não foi possível carregar os clientes." + [Tentar de novo]. Os filtros são mantidos |
| Sem permissão | Não acontece pelo menu (o item não aparece); se a URL for acessada direto → tela de acesso negado (§8) |

## 4. Ações destrutivas e reversão

O backend distingue três níveis de "tirar algo de cena". A interface deixa a diferença clara e **põe a ação segura na frente** (Norman: restrições; Shneiderman, regra 6).

| Nível | Exemplos na API | Reversível? | Padrão de interface |
|---|---|---|---|
| **Mudar status** | Cancelar conta, encerrar contrato, suspender processo, cancelar prazo | Sim (reabrir/reativar) | Ação direta, sem diálogo. Snack-bar com **[Desfazer]** que chama a transição inversa quando ela existe |
| **Desativar** | Cliente, usuário, processo | Sim (`/reativar`) | Sem diálogo; snack-bar "Cliente desativado. [Desfazer]". O registro sai da lista padrão e o filtro "Situação" o traz de volta |
| **Excluir de vez** | `DELETE` em cliente, processo, atividade, conta etc. | **Não** | Diálogo de confirmação que nomeia o objeto e a consequência; botão destrutivo com verbo + objeto; foco inicial em **Cancelar** |

Diálogo de exclusão (modelo):

```
┌──────────────────────────────────────────────────────────┐
│ Excluir o cliente Ana Souza?                             │
│                                                          │
│ O cadastro e os 3 documentos anexados serão apagados     │
│ de vez. Isso não pode ser desfeito.                      │
│                                                          │
│ Se você só não quer mais vê-lo na lista, desative-o:     │
│ o histórico continua guardado.                           │
│                                                          │
│                 [Cancelar]  [Desativar]  [Excluir cliente] │
└──────────────────────────────────────────────────────────┘
```

**Quando o backend recusa** (422 com tipo conhecido), a mensagem explica e oferece a saída:

| Tipo do problema | Mensagem | Saída oferecida |
|---|---|---|
| `cliente-vinculado-a-processo` (RN13) | "Ana Souza está em 2 processos e não pode ser excluída." | [Desativar cliente] · [Ver processos] |
| `cliente-com-contratos` | "Este cliente tem contratos registrados." | [Desativar cliente] · [Ver contratos] |
| `conta-com-pagamentos` | "Esta conta já tem pagamentos. Estorne-os antes de excluir, ou cancele a conta." | [Cancelar conta] · [Ver pagamentos] |
| `grupo-com-usuarios` | "Há usuários neste grupo. Mova-os para outro grupo antes de excluir." | [Ver usuários do grupo] |
| `categoria-em-uso` | "Esta categoria classifica lançamentos e não pode ser excluída. Você pode renomeá-la." | [Renomear] |

**Regra:** só mostrar "Excluir" para quem tem a permissão `*_EXCLUIR`. Como os grupos Advogado, Estagiário e Usuário não a têm, para eles o menu de ações não oferece exclusão.

## 5. Transições de status

Toda entidade com ciclo de vida segue o mesmo padrão: **o status atual aparece como badge e as ações válidas aparecem como botões; as inválidas não aparecem**. Isso torna o erro 422 `transicao-de-status-invalida` impossível pela interface (Norman: restrições lógicas; Nielsen 5).

### Atividade

```
                 Iniciar               Concluir
   A fazer ───────────────▶ Em andamento ─────────▶ Concluída
      │                   ▲      │                     │
      │          Retomar  │      │                     │ Reabrir
      │                   │      │                     ▼
      │                 Refazer ◀───────────────────────┘
      │
      └── Bloquear (de A fazer, Em andamento, Refazer) ──▶ Bloqueada ── Desbloquear ──▶ status anterior
      └── Cancelar (de qualquer status não final) ──▶ Cancelada
```

| Status atual | Ação primária | Ações secundárias (menu) |
|---|---|---|
| A fazer | **Iniciar** | Bloquear · Delegar · Cancelar |
| Em andamento | **Concluir** | Bloquear · Delegar · Cancelar |
| Refazer | **Retomar** | Bloquear · Delegar · Cancelar |
| Bloqueada | **Desbloquear** (volta para "{statusAnterior}") | Cancelar |
| Concluída | — | Reabrir (vai para Refazer) |
| Cancelada | — | — (estado final) |
| Na fila da equipe, sem responsável | **Assumir** (se for membro) | — |

- **Bloquear pede o motivo** num campo de texto opcional. A interface faz duas chamadas, `bloquear` e depois `comentarios` com o texto "Bloqueada: {motivo}", porque a API de bloqueio não recebe motivo. Isso dá contexto a quem vai desbloquear (Norman: conhecimento no mundo).
- **Cancelar é estado final:** pede confirmação simples com o aviso "Não poderá ser reaberta".
- **Concluir** mostra um snack-bar "Atividade concluída. [Desfazer]", e o desfazer chama `reabrir`. Atenção: `reabrir` leva para **Refazer**, não de volta para Em andamento. Por isso o texto do desfazer é "Reabrir", para não prometer o que não acontece.

### Demais ciclos

| Entidade | Ações por status |
|---|---|
| Processo | Ativo → [Suspender] [Desativar] · Suspenso → [Reativar] [Desativar] · Desativado → [Reativar]. Movimentação só em processo **ativo** (422 `processo-nao-ativo`): em suspenso/desativado, o botão "+ Movimentação" é substituído por um aviso "Reative o processo para registrar movimentações" |
| Prazo | Pendente → [Cumprir] [Cancelar] · Cumprido/Cancelado → [Reabrir]. Só o pendente é editável |
| Audiência | Agendada → [Marcar como realizada] [Cancelar] · Realizada/Cancelada → [Reabrir]. Só a agendada é editável |
| Conta | Aberta/Atrasada → [Registrar pagamento] [Cancelar] · Paga → (estorno pelo pagamento) · Cancelada → somente leitura (exceto classificação) |
| Contrato | Vigente → [Encerrar] [Cancelar] · Encerrado/Cancelado → [Reabrir]. Só o vigente é editável (422 `contrato-nao-editavel`) |

## 6. Erros

A API responde no formato **Problem Details (RFC 9457)**: `type` (`/problemas/<codigo>`), `title`, `status`, `detail` e, em validação, `campos`. O frontend trata por **código**, não por texto, e mostra mensagens próprias. O catálogo completo está em [07 §4](07-conteudo-e-microcopy.md#4-catálogo-de-mensagens-de-erro).

| HTTP | Situação | Onde aparece | Comportamento |
|---|---|---|---|
| 400 `dados-invalidos` | Campo inválido | No campo (via `campos`) + resumo no topo do formulário | Mantém os dados; foco no 1º campo |
| 401 `nao-autenticado` | Token vencido ou revogado | Tela de login (§7) | Encerra a sessão e vai para `/entrar?voltar=` com "Sua sessão terminou. Entre de novo para continuar de onde parou."; o rascunho é restaurado depois |
| 403 `sem-permissao` | Permissão mudou durante a sessão | Snack-bar persistente: "Você não tem mais permissão para esta ação. Peça ao proprietário do escritório." | Some a ação da tela após o próximo login |
| 404 `*-nao-encontrado` | Registro excluído por outra pessoa ou de outro escritório | Página `jd-estado`: "Registro não encontrado." + [Voltar para a lista] | Mesma mensagem para inexistente e de outro escritório (segurança, `doc-mvp` §5) |
| 409 conflito | Nome repetido (`grupo-ja-existe`, `equipe-ja-existe`, `categoria-ja-existe`), documento, CNJ ou e-mail já cadastrados, backup já em andamento | No campo correspondente (ou na ação) | "Já existe uma equipe com este nome." / "Já existe um processo com este número CNJ. [Abrir processo]" |
| 413 `arquivo-muito-grande` | Upload > 25 MB | No item do upload | "O arquivo tem 31 MB; o limite é 25 MB." |
| 422 regra de negócio | Ver o catálogo | Perto da ação que falhou (diálogo ou faixa no formulário) | Explicar + oferecer saída (§4) |
| 422 `limite-do-plano` | RN09 | Faixa informativa (§9) | Explica o que continua possível |
| 410 `arquivo-expirado` | Backup/exportação com mais de 7 dias | No item da lista | "Este arquivo expirou. Peça um novo." + [Pedir de novo] |
| 429 `muitas-tentativas` | 5 falhas de login em 15 min | Na tela de login | "Muitas tentativas. Tente de novo em {N} minutos.", com N calculado do cabeçalho `Retry-After` (em segundos, arredondado para cima) |
| 5xx / rede | Falha do servidor ou sem conexão | Snack-bar com [Tentar de novo] | Nunca mostrar stack ou código cru. Em GET, tenta 1 vez sozinho |

**Tom:** diz o que aconteceu e como resolver, sem culpar a pessoa e sem humor. Ver [07 §1](07-conteudo-e-microcopy.md#1-voz-e-tom).

## 7. Sessão e autenticação

**Como o backend funciona (ADR-018, renovação deslizante):** cada token vale **15 minutos** (`expiraEm`, em segundos). `POST /api/autenticacao/renovar`, chamado com o token ainda válido, devolve um token novo e **revoga o antigo** (uso único). A sessão dura **no máximo 12 horas** desde o login. Perto desse limite, o último token já vem com `expiraEm` menor, e depois a renovação responde 401 `sessao-expirada`.

O objetivo é que **quem está trabalhando nunca seja interrompido**, e que uma máquina esquecida aberta no escritório não fique logada para sempre (sigilo profissional).

1. **Renovar enquanto há uso.** Dois minutos antes do fim do token, se a pessoa **clicou ou digitou** desde a última renovação, a interface renova sem dizer nada. Requisições automáticas (contador de notificações) **não contam como uso**: senão a sessão nunca terminaria numa aba esquecida. A inatividade máxima fica entre 13 e 15 minutos.
2. **Avisar antes de encerrar por falta de uso.** Sem uso, aparece um aviso não modal com ação: *"Sua sessão termina em 2 minutos por falta de uso." [Continuar conectado]*. A ação renova. Cumpre a WCAG 2.2.1 (avisar antes de um limite de tempo e permitir estendê-lo).
3. **Avisar do limite de 12 horas.** Quando a API recusa renovar (`sessao-expirada`), o token atual ainda vale até o fim, e o aviso muda para: *"Sua sessão chegou ao limite de 12 horas e termina em N minutos. Salve o que está fazendo." [Entendi]*. Não há "continuar", porque o limite não se estende.
4. **No fim, voltar ao mesmo ponto.** Quando o token vence, ou quando qualquer chamada responde 401 (token revogado), a sessão é encerrada e a pessoa vai para `/entrar?voltar=/rota/atual&motivo=sessao-expirada`. A tela de login explica, sem cara de erro: *"Sua sessão terminou. Entre de novo para continuar de onde parou."* Depois de entrar, volta para a rota de origem.
5. **Prevenir a perda.** Formulários com texto longo (atividade, movimentação, comentário, observações) guardam **rascunho no `sessionStorage`** a cada 2 s de pausa, por usuário + rota, e o restauram depois do novo login com o aviso "Recuperamos o texto que você estava digitando." Depois de salvar com sucesso, o rascunho é apagado. Com a renovação, isso só importa depois de inatividade longa ou do limite de 12 horas, mas continua necessário.

**Uma renovação por vez:** como o token antigo é revogado, a interface nunca dispara duas renovações em paralelo. Uma aba **duplicada** copia o mesmo token; quando uma das abas renova, a outra recebe 401 e volta ao login. Abrir em **nova aba** pede login, porque o token não é compartilhado entre abas (ver armazenamento abaixo).

**Logout:** a ação "Sair" chama `POST /api/autenticacao/sair` (revoga o token), limpa o token e os rascunhos e vai para `/entrar` com a mensagem "Você saiu do Juridora." Não há confirmação, porque sair não destrói nada.

**Armazenamento do token:** em memória + `sessionStorage` (some ao fechar a aba), nunca `localStorage`, porque se trata de dado sigiloso em máquina compartilhada de escritório (`politica-de-seguranca.md`).

## 8. Permissões na interface

Fonte: `permissoes` em `GET /api/perfil` (e no token), mais `proprietario`. O backend é a garantia; a interface só **evita mostrar o que não vai funcionar** (guia de interface, princípio 4).

| Situação | Comportamento |
|---|---|
| Seção inteira sem permissão de visualizar | Item some do menu; rota protegida por *guard* → página "Você não tem acesso a esta área. Fale com o proprietário do escritório." |
| Ação sem permissão (ex.: criar, excluir) | Botão **não aparece** |
| Parte da tela sem permissão (financeiro no painel, aba Financeiro na ficha) | Bloco/aba não aparece. Não mostrar "R$ ••••", que só chama atenção para o que a pessoa não pode ver |
| Exceção: o usuário **sabe** que a ação existe e vai procurá-la (ex.: estagiário procurando "Delegar") | Botão desabilitado **com explicação** em *tooltip* acessível: "Só advogados, gerentes e o proprietário podem delegar." |
| Permissões mudaram | Valem no **próximo login** (comportamento do backend). Em "Meu perfil", o aviso "Alterações de permissão valem a partir do próximo login." |

"Meu perfil" mostra as **permissões efetivas** do usuário em linguagem natural, agrupadas por recurso ("Clientes: ver, cadastrar, editar"). Responde "por que não consigo fazer X?" sem precisar perguntar à proprietária.

## 9. Limites do plano (RN09)

O plano Free permite 2 usuários ativos, 50 clientes, 50 processos e 1 GB de documentos. Os limites vêm de `GET /api/escritorio` → `limites`.

- **Configurações › Escritório** mostra o **uso de cada limite** com barra e texto ("Clientes: 42 de 50").
- **A partir de 80%,** a lista correspondente mostra uma faixa informativa (família Informação, não Alerta): *"Você usou 42 de 50 clientes do plano. Ao chegar ao limite, ainda será possível consultar, editar, desativar e exportar."*
- **No limite (422 `limite-do-plano`),** o botão "Novo cliente" continua visível. Ao clicar, abre um diálogo explicando o limite e as saídas reais: excluir cadastros sem uso (só a exclusão libera vaga, RN09) e exportar os dados. Sem dark patterns: **não há upgrade no MVP**, então nada de "Assine o Pro".

## 10. Notificações

- **Sino no cabeçalho** com contador de não lidas (`GET /api/notificacoes/contagem`), atualizado a cada 60 s e ao voltar para a aba (`visibilitychange`). O contador tem rótulo acessível ("3 notificações não lidas") e mostra "9+" acima de 9.
- **O painel do sino** lista as 10 mais recentes. Clicar marca como lida e abre a entidade (`entidade` + `entidadeId` → ficha da atividade ou do processo, na aba certa). Há os botões "Marcar todas como lidas" e "Ver todas".
- **Uma mudança no contador** é anunciada a leitores de tela só quando aumenta, para não gerar ruído.
- **Retenção:** notificações lidas somem depois de 90 dias. A central informa isso no rodapé, para ninguém achar que perdeu algo.

## 11. Upload de documentos

Documentos podem ser anexados a cliente, processo, atividade e contrato. Aceita PDF, imagens (PNG, JPG, JPEG, WEBP, HEIC) e Office/OpenDocument (DOC, DOCX, XLS, XLSX, PPT, PPTX, ODT, ODS, RTF), com **até 25 MB** por arquivo.

- **Área de soltar + botão "Escolher arquivos"** (arrastar nunca é o único caminho). O `accept` do `<input>` lista os tipos acima.
- **Validação antes do envio** (tipo e tamanho), com a mensagem no item: "planilha.numbers: tipo não aceito. Envie PDF, imagem ou arquivo do Office."
- **Progresso por arquivo,** com opção de cancelar. Uma falha num arquivo não cancela os outros.
- **Cada documento na lista** mostra nome, tamanho, quem anexou e quando, com [Baixar] e [Excluir] (este com confirmação). Também aparece o uso do armazenamento do plano.

## 12. Tempo de resposta e carregamento

| Duração | Tratamento (limiares de Nielsen e Doherty) |
|---|---|
| < 300 ms | Nada (evita "piscar") |
| 300 ms – 2 s | *Skeleton* em listas e fichas; spinner dentro do botão em ações |
| 2 – 10 s | Mensagem de progresso ("Gerando relatório…") |
| > 10 s (backup/exportação) | Processo em segundo plano: a solicitação vira item na lista com status, a pessoa pode sair da tela e uma notificação/badge avisa quando ficar pronto |

**Atualização otimista** só em ações reversíveis e frequentes: mudar status de atividade no quadro e marcar notificação como lida. Se a API falhar, a tela volta ao estado anterior e explica o motivo.
