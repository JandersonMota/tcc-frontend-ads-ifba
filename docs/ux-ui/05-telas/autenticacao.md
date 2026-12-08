# Entrar e criar conta

## 1. Criar conta (cadastro do escritório, HU05)

**Objetivo:** Helena cria o escritório e já entra no sistema, **sem segundo passo**. É a primeira impressão do produto (efeito pico-fim e nível visceral de Norman), e a promessa "é simples" precisa se cumprir aqui.

**API:** `POST /api/autenticacao/cadastro` (`nomeEscritorio`, `nome`, `email`, `senha` de 8 a 72 caracteres, todos obrigatórios) → `201` com `escritorioId` e `usuarioId`.

```
┌─────────────────────────────────────────────┐
│ Juridora                                    │
│ Crie a conta do seu escritório              │
│ Gratuito para até 2 usuários e 50 processos.│
│                                             │
│ Nome do escritório                          │
│ [Silva & Associados                       ] │
│ Seu nome                                    │
│ [Helena Silva                             ] │
│ E-mail                                      │
│ [helena@silva.adv.br                      ] │
│ Senha                                       │
│ [••••••••••                          👁 ]  │
│ Mínimo de 8 caracteres.                     │
│                                             │
│ [         Criar conta do escritório       ] │
│                                             │
│ Já tem conta? Entrar                        │
└─────────────────────────────────────────────┘
```

**Decisões:**

- **Quatro campos, uma coluna,** com `autocomplete` correto (`organization`, `name`, `email`, `new-password`). O gerenciador de senhas do navegador funciona (WCAG 3.3.8: sem teste cognitivo).
- **Senha:** botão mostrar/ocultar (rótulo "Mostrar senha", `aria-pressed`). Requisito mostrado **antes** de errar ("Mínimo de 8 caracteres.") e não como erro depois. **Sem campo "confirmar senha":** o botão de mostrar resolve o mesmo problema com menos esforço (WCAG 3.3.7, sem redigitação).
- **Os limites do plano aparecem no subtítulo,** de forma neutra. É transparência, não venda.
- **Após o `201`,** a interface **faz o login automaticamente** com as mesmas credenciais e vai para o painel com os primeiros passos. Pedir para entrar de novo seria redundante.
- **Erro `email-ja-cadastrado` (409):** a mensagem aparece no campo e-mail: "Este e-mail já tem conta no Juridora. [Entrar]".
- **Consentimento LGPD:** o texto "Ao criar a conta, você concorda com os [Termos] e a [Política de privacidade]" aparece junto ao botão. **Não há caixa pré-marcada.**

## 2. Entrar (HU06)

**API:** `POST /api/autenticacao/login` (`email`, `senha`) → `token`, `tipo`, `expiraEm`. Em seguida, `GET /api/perfil` (nome, permissões, `proprietario`).

```
┌─────────────────────────────────────────────┐
│ Juridora                                    │
│ Entrar                                      │
│                                             │
│ E-mail                                      │
│ [                                         ] │
│ Senha                                       │
│ [                                    👁 ]  │
│                                             │
│ [                  Entrar                 ] │
│                                             │
│ Ainda não tem conta? Criar conta do escritório │
└─────────────────────────────────────────────┘
```

| Situação | Comportamento |
|---|---|
| Credenciais erradas (401) | Faixa acima do formulário: "E-mail ou senha incorretos." Mensagem genérica por segurança. O e-mail é mantido, a senha é limpa e o foco vai para a senha |
| 5 falhas (429 `muitas-tentativas`) | "Muitas tentativas. Por segurança, aguarde {N} minutos e tente de novo." N vem do `Retry-After`. O botão fica desabilitado com contagem regressiva visível |
| Usuário desativado | Mesma mensagem genérica (a API não diferencia) |
| `?voltar=/rota` | Após entrar, vai para a rota de origem em vez do painel |
| Sucesso | Painel (ou `voltar`). Se a pessoa não tiver `DASHBOARD_VISUALIZAR`, vai para a primeira seção que puder ver |

**Fora do MVP, e a tela não promete:** o backend não tem "Esqueci minha senha", e a edição de usuário (`PUT /api/usuarios/{id}`) só troca nome e e-mail, então nem o proprietário consegue redefinir uma senha. **Não mostrar o link.** Um link que não funciona é pior que nenhum. **Lacuna registrada para o backend:** recuperação de senha por e-mail ou, no mínimo, redefinição pelo proprietário. Sem isso, quem esquece a senha perde o acesso.

## 3. Sessão terminada e saída

Com a renovação automática ([04 §7](../04-padroes-de-interacao.md#7-sessão-e-autenticação)), a sessão só termina por falta de uso, pelo limite de 12 horas ou por "Sair". Nos três casos a pessoa chega à tela **Entrar**, que explica o motivo numa faixa informativa (azul, `role="status"`), e não de erro:

| `?motivo=` | Faixa |
|---|---|
| `sessao-expirada` | "Sua sessão terminou. Entre de novo para continuar de onde parou." (com `?voltar=` para a rota de origem) |
| `saiu` | "Você saiu do Juridora." |

O diálogo de login por cima da tela, previsto antes da renovação, **foi descartado**: com a renovação, a sessão só cai depois de inatividade ou do limite de 12 h, e o rascunho cobre o texto digitado. Ele custaria uma fila de requisições pendentes para um caso raro.

## 4. Como validar

- **Tempo entre abrir "Criar conta" e ver o painel:** meta abaixo de 60 s.
- **Taxa de erro no cadastro** (envios com 400/409 ÷ envios).
- **Teste com 5 pessoas:** "Crie a conta do seu escritório e entre." Medir o SEQ e observar hesitação no campo de senha.
