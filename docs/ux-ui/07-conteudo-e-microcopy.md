# 07 – Conteúdo e microcopy

## 1. Voz e tom

O Juridora fala como **um colega de escritório competente:** direto, educado e sem jargão de informática. O jargão jurídico é bem-vindo, porque é a língua do usuário (Nielsen 2).

| Princípio | Assim | Não assim |
|---|---|---|
| Verbo + objeto nos botões | "Cadastrar cliente", "Registrar recebimento" | "Enviar", "OK", "Confirmar" |
| Voz ativa, 2ª pessoa | "Você usou 42 de 50 clientes." | "O limite está próximo de ser atingido." |
| Erro = o que houve + como resolver | "CPF inválido: confira os 11 dígitos." | "Erro de validação no campo documento." |
| Sem culpa | "Não encontramos este CEP; preencha o endereço." | "CEP inválido digitado." |
| Sem código cru | "Registro não encontrado." | "404 Not Found", "cliente-nao-encontrado" |
| Sem humor em erro | "Não foi possível salvar. Tente de novo." | "Ops! Algo deu errado 😅" |
| Curto (Krug: corte metade) | "Nenhum cliente cadastrado ainda." | "Parece que você ainda não cadastrou nenhum cliente no sistema. Que tal começar agora?" |
| Caixa de sentença | "Novo processo" | "NOVO PROCESSO", "Novo Processo" |

**Emoji:** só no estado "tudo em dia" de Minhas atividades (🎉), como recompensa. Nunca em erros.

## 2. Padrões de frases

| Situação | Modelo | Exemplo |
|---|---|---|
| Sucesso ao criar | "{Objeto} cadastrado." | "Cliente cadastrado." |
| Sucesso com consequência | "{Ação feita}. {Consequência}." | "Recebimento registrado. A conta está paga." |
| Desfazer | "{Ação feita}. [Desfazer]" | "Cliente desativado. [Desfazer]" |
| Vazio (sem dados) | "Nenhum {objeto} {estado} ainda." + [Ação] | "Nenhum processo cadastrado ainda. [Cadastrar primeiro processo]" |
| Vazio (filtro) | "Nenhum {objeto} encontrado para '{termo}'." + [Limpar filtros] | — |
| Confirmação destrutiva (título) | "Excluir {o/a} {objeto} {nome}?" | "Excluir o processo 0001234-91…?" |
| Confirmação (botão) | "Excluir {objeto}" | "Excluir processo" |
| Sem permissão | "Só {grupos} podem {ação}." / "Fale com o proprietário do escritório." | "Só advogados, gerentes e o proprietário podem delegar." |
| Opcional | "{Rótulo} (opcional)" | "E-mail (opcional)" |
| Aviso antes de notificar | "{Pessoa} será notificado(a)." | "Lucas será notificado." |

## 3. Rótulos dos valores da API

O frontend **nunca** mostra o valor cru do enum. Os rótulos ficam num único arquivo (`rotulos.ts`), para manter a consistência.

| Enum (API) | Valores → rótulo |
|---|---|
| `TipoCliente`, `tipoPessoa` | `PF` → Pessoa física · `PJ` → Pessoa jurídica |
| `EstadoCivil` | `SOLTEIRO` → Solteiro(a) · `CASADO` → Casado(a) · `SEPARADO` → Separado(a) · `DIVORCIADO` → Divorciado(a) · `VIUVO` → Viúvo(a) · `UNIAO_ESTAVEL` → União estável |
| Situação do cliente | `ATIVO` → Ativos · `DESATIVADO` → Desativados · `TODOS` → Todos |
| `StatusProcesso` | `ATIVO` → Ativo · `SUSPENSO` → Suspenso · `DESATIVADO` → Desativado |
| Polo da parte | `ATIVO` → Polo ativo (autor) · `PASSIVO` → Polo passivo (réu) · `TERCEIRO` → Terceiro |
| `StatusAtividade` | `A_FAZER` → A fazer · `EM_ANDAMENTO` → Em andamento · `REFAZER` → Refazer · `BLOQUEADA` → Bloqueada · `CONCLUIDA` → Concluída · `CANCELADA` → Cancelada |
| `Prioridade` | `ALTA` → Alta · `MEDIA` → Média · `BAIXA` → Baixa |
| `StatusPrazo` | `PENDENTE` → Pendente (ou **Vencido** se `vencido`) · `CUMPRIDO` → Cumprido · `CANCELADO` → Cancelado |
| `TipoAudiencia` | `CONCILIACAO` → Conciliação · `MEDIACAO` → Mediação · `INSTRUCAO` → Instrução · `JULGAMENTO` → Julgamento · `INSTRUCAO_E_JULGAMENTO` → Instrução e julgamento · `UNA` → Una · `JUSTIFICACAO` → Justificação · `OUTRA` → Outra |
| `StatusAudiencia` | `AGENDADA` → Agendada · `REALIZADA` → Realizada · `CANCELADA` → Cancelada |
| `StatusConta` | `ABERTA` → Aberta · `ATRASADA` → Atrasada · `PAGA` → Paga · `CANCELADA` → Cancelada |
| `FormaPagamento` | `PIX` → Pix · `BOLETO` → Boleto · `CARTAO` → Cartão · `DINHEIRO` → Dinheiro · `TRANSFERENCIA` → Transferência |
| `TipoHonorario` | `FIXO` → Fixo · `PARCELADO` → Parcelado · `POR_ETAPA` → Por etapa |
| `StatusContrato` | `VIGENTE` → Vigente (ou **Vencido** se `vencido`) · `ENCERRADO` → Encerrado · `CANCELADO` → Cancelado |
| `TipoCategoria` | `RECEITA` → Receita · `DESPESA` → Despesa |
| Origem do lançamento | `AVULSA` → Lançada à mão · `PAGAMENTO` → De pagamento |
| Agrupamento do fluxo | `DIA` → Por dia · `MES` → Por mês |
| Conjuntos de exportação | `ESCRITORIO` → Escritório · `USUARIOS` → Usuários · `CLIENTES` → Clientes · `PROCESSOS` → Processos · `ATIVIDADES` → Atividades · `FINANCEIRO` → Financeiro · `DOCUMENTOS` → Documentos · `AUDITORIA` → Auditoria |
| Formato de exportação | `CSV` → CSV (abre no Excel) · `JSON` → JSON (para sistemas) |
| Status da solicitação | `PENDENTE` → Na fila · `EM_ANDAMENTO` → Gerando… · `CONCLUIDA` → Pronto · `FALHOU` → Falhou · `EXPIRADA` → Expirado |

**Permissões** (perfil, grupos): `*_VISUALIZAR` → ver · `*_CRIAR` → cadastrar/criar/registrar · `*_EDITAR` → editar · `*_EXCLUIR` → excluir · `ATIVIDADE_DELEGAR` → delegar · `FINANCEIRO_PAGAMENTO_REGISTRAR` → registrar pagamentos · `EQUIPE_MEMBROS_DEFINIR` → definir os membros · `USUARIO_GRUPO_TROCAR` → trocar o grupo · `USUARIO_DESATIVAR` → desativar · `USUARIO_PERMISSOES_CONFIGURAR` → configurar grupos e permissões · `DASHBOARD_VISUALIZAR` → ver o painel · `AUDITORIA_VISUALIZAR` → ver a auditoria.

## 4. Catálogo de mensagens de erro

O tratamento é por `type` (`/problemas/<codigo>`). Se o código não estiver no catálogo, o frontend mostra o `detail` da API, que já vem em português, e registra o caso para revisão.

### Gerais

| Código | Mensagem |
|---|---|
| `dados-invalidos` | (por campo, via `campos`) + resumo "{N} campos precisam de atenção." |
| `nao-autenticado` | Na tela de login: "Sua sessão terminou. Entre de novo para continuar de onde parou." |
| `sessao-expirada` (ao renovar) | Aviso: "Sua sessão chegou ao limite de 12 horas e termina em {N} minutos. Salve o que está fazendo." |
| `credenciais-invalidas` | "E-mail ou senha incorretos." (não diz qual dos dois) |
| `sem-permissao` | "Você não tem permissão para esta ação. Fale com o proprietário do escritório." |
| `muitas-tentativas` | "Muitas tentativas. Por segurança, aguarde {N} minutos e tente de novo." |
| `limite-do-plano` | "O plano do escritório permite até {limite} {itens}. Consultar, editar, desativar e exportar continuam liberados." |
| `transicao-de-status-invalida` | "Esta ação não está disponível no status atual. A tela foi atualizada." (e recarrega o registro: outra pessoa mudou o status) |
| `*-nao-encontrado(a)` | "Registro não encontrado. Ele pode ter sido excluído." + [Voltar para a lista] |
| `arquivo-muito-grande` | "O arquivo tem {X} MB; o limite é 25 MB." |
| `tipo-de-arquivo-nao-aceito` | "Tipo de arquivo não aceito. Envie PDF, imagem (PNG, JPG, WEBP, HEIC) ou documento do Office/OpenDocument." |
| `arquivo-expirado` / `arquivo-indisponivel` | "Este arquivo expirou ou não está mais disponível. Peça um novo." |
| Rede / 5xx | "Não foi possível falar com o servidor. Verifique sua conexão e tente de novo." |

### Por módulo

| Código | Mensagem | Saída |
|---|---|---|
| `email-ja-cadastrado` | "Este e-mail já está em uso no Juridora." | [Entrar] (no cadastro) |
| `documento-ja-cadastrado` | "Já existe um cliente com este {CPF/CNPJ} (inclusive entre os desativados)." | [Abrir cadastro] |
| `cliente-vinculado-a-processo` | "Este cliente está em processos e não pode ser excluído." | [Desativar] · [Ver processos] |
| `cliente-com-contratos` / `processo-com-contratos` | "Há contratos ligados a este {cliente/processo}." | [Desativar] · [Ver contratos] |
| `numero-cnj-ja-cadastrado` | "Já existe um processo com este número CNJ." | [Abrir processo] |
| `processo-nao-ativo` | "Movimentações só podem ser registradas em processos ativos." | [Reativar processo] |
| `documento-da-parte-repetido` | "Esta parte já está no processo." | — |
| `prazo-finalizado` / `audiencia-finalizada` | "Este {prazo/audiência} já foi {cumprido/realizada} ou cancelado(a). Reabra para editar." | [Reabrir] |
| `atividade-finalizada` | "Esta atividade já foi concluída ou cancelada." | [Reabrir] (se concluída) |
| `atividade-nao-assumivel` | "Esta atividade não está mais na fila ou você não é membro da equipe." | Recarrega a fila |
| `conta-nao-editavel` | "Contas pagas ou canceladas não podem ser editadas. Você ainda pode mudar a classificação." | [Classificar] |
| `conta-nao-permite-pagamento` | "Esta conta está paga ou cancelada." | — |
| `pagamento-acima-do-saldo` | "O valor passa do saldo da conta ({saldo})." | Campo valor |
| `conta-com-pagamentos` | "Esta conta já tem pagamentos. Estorne-os antes de excluir, ou cancele a conta." | [Cancelar conta] |
| `parcela-de-parcelamento` | "Uma parcela não pode ser excluída sozinha. Cancele a parcela ou exclua o parcelamento inteiro." | [Cancelar parcela] |
| `lancamento-de-pagamento` | "Este lançamento veio de um pagamento. Para alterá-lo, estorne o pagamento na conta." | [Ir para a conta] |
| `contrato-nao-editavel` | "Só contratos vigentes podem ser editados." | [Reabrir] |
| `honorarios-excedem-contrato` | "A soma dos honorários passaria do valor do contrato (disponível: {valor})." | Campo valor |
| `contrato-abaixo-dos-honorarios` | "O valor não pode ficar abaixo dos honorários já vinculados ({valor})." | Campo valor |
| `honorario-fora-do-contrato` | "O honorário precisa ser do mesmo cliente (e processo) do contrato." | — |
| `categoria-em-uso` / `centro-custo-em-uso` | "Está em uso e não pode ser excluído. Você pode renomear." | [Renomear] |
| `grupo-com-usuarios` | "Há usuários neste grupo. Mova-os antes de excluir." | [Ver usuários] |
| `grupo-proprietario-protegido` | "O grupo do proprietário não pode ser alterado." | — |
| `proprietario-nao-desativavel` | "O proprietário do escritório não pode ser desativado." | — |
| `portabilidade-em-andamento` | "Já há um backup ou exportação em andamento. Aguarde terminar." | — |

## 5. Ajuda no ponto de uso

Não há manual separado no MVP (o `doc-mvp` tem o manual do usuário). A ajuda fica **onde a dúvida nasce** (Nielsen 10):

- **Dicas sob campos que confundem:** CNJ ("20 dígitos, com ou sem pontuação"), data de início do prazo ("Data da intimação ou publicação"), tipo de categoria ("Não muda depois").
- **"Como funciona?" recolhível** nos estados vazios do Financeiro e das Equipes.
- **Ícone (?) só onde a dica não cabe:** abre um *popover* acessível, nunca um modal.
