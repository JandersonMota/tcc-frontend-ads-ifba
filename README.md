# Juridora – Frontend

Interface web do **Juridora**, sistema de gestão jurídica SaaS multi-tenant para escritórios de advocacia (MVP do TCC de Análise e Desenvolvimento de Sistemas – IFBA).

- Backend (API REST): [`tcc-backend-ads-ifba`](https://github.com/JandersonMota/tcc-backend-ads-ifba)
- Documentação do MVP: [`tcc-ads-ifba`](https://github.com/JandersonMota/tcc-ads-ifba) (`doc-mvp/`)
- Documentação de UX/UI do frontend: [`docs/ux-ui/`](docs/ux-ui/README.md)

## Tecnologias

| Item                | Tecnologia                          |
| ------------------- | ----------------------------------- |
| Framework           | Angular 22 (componentes standalone) |
| Componentes visuais | Angular Material 22 (Material 3)    |
| Estilos             | SCSS                                |
| Testes              | Vitest (`ng test`)                  |
| Node                | 24 LTS (`.nvmrc`)                   |
| Formatação          | Prettier                            |

Datas, números e moeda saem no padrão brasileiro (`LOCALE_ID` `pt-BR`, moeda `BRL`).

## Pré-requisitos

- Node 24 LTS. Com o nvm-windows: `nvm install 24` e `nvm use 24` (em terminal de administrador).
- A API rodando em `localhost:8080`. No repositório do backend:
  `docker compose -f docker/docker-compose.yml --profile api up -d --build`.

## Como executar (backend + frontend)

Passo a passo para rodar o Juridora completo na máquina local.

1. **Ative o Node 24.** Com o nvm-windows, num terminal de administrador:

   ```powershell
   nvm install 24   # só na primeira vez
   nvm use 24
   ```

   Feche e abra o terminal de novo e confira com `node -v` (deve mostrar `v24.x`). Se aparecer “node não é reconhecido”, nenhuma versão está ativa: rode o `nvm use` outra vez.

2. **Suba o backend.** Com o Docker em execução, no repositório [`tcc-backend-ads-ifba`](https://github.com/JandersonMota/tcc-backend-ads-ifba):

   ```bash
   docker compose -f docker/docker-compose.yml --profile api up -d --build
   ```

   Espere a API terminar de iniciar e confira se http://localhost:8080/v3/api-docs responde. Se não responder, veja os logs com `docker compose -f docker/docker-compose.yml logs -f`.

3. **Instale as dependências do frontend.** Na pasta deste repositório:

   ```bash
   npm ci
   ```

4. **Inicie o frontend:**

   ```bash
   npm start
   ```

   Deixe o terminal aberto: fechar o terminal encerra o servidor. A primeira compilação leva alguns segundos; o servidor está pronto quando aparecer `➜  Local: http://localhost:4200/`.

5. **Abra http://localhost:4200** no navegador. As chamadas a `/api` vão para o backend pelo proxy (veja abaixo).

Para parar: `Ctrl+C` no terminal do `npm start` e, no repositório do backend, `docker compose -f docker/docker-compose.yml --profile api down`.

## Comandos

```bash
npm ci            # instala as dependências do package-lock.json
npm start         # ng serve em http://localhost:4200 (com proxy para a API)
npm run build     # build de produção em dist/
npm test          # testes (Vitest); no CI: npx ng test --watch=false
npx prettier --write "src/**/*.{ts,html,scss}"   # formata o código
```

O `ng serve` encaminha tudo o que começa com `/api` para `http://localhost:8080` (`proxy.conf.json`): o navegador só fala com a origem do frontend, sem configurar CORS no desenvolvimento.

## Cliente da API

O cliente TypeScript da API (modelos e uma função por operação) é **gerado** da especificação OpenAPI do backend pelo [ng-openapi-gen](https://github.com/cyclosproject/ng-openapi-gen) e fica em `src/app/api/`. Não edite esses arquivos: eles são refeitos a cada geração.

```bash
npm run api:atualizar   # baixa http://localhost:8080/v3/api-docs para openapi/juridora-api.json
npm run api:gerar       # gera src/app/api/ a partir de openapi/juridora-api.json
```

A especificação (`openapi/juridora-api.json`, com chaves ordenadas para o diff mostrar só o que mudou) e o código gerado ficam no repositório; o CI gera de novo e falha se `src/app/api/` não bater com a especificação. Mudou a API: suba o backend, rode os dois comandos e faça commit dos dois.

Uso, com o serviço `Api` (devolve uma `Promise` com o corpo) ou com a função direto (`Observable`):

```ts
import { Api } from './api/api';
import { buscarProcesso } from './api/fn/processos/buscar-processo';

const api = inject(Api);
const processo = await api.invoke(buscarProcesso, { id });
```

O nome de cada função é o `operationId` do backend: o método do controller, com o recurso quando o nome se repete (`buscarProcesso`, `listarDocumentosDoCliente`). Os relatórios financeiros têm uma versão por formato (`fluxoDeCaixa$Json`, `fluxoDeCaixa$Csv`).

## Estrutura

```
src/app/
├── api/            cliente gerado da API (não editar)
├── nucleo/         sessão (token, renovação, guards), interceptor HTTP e casca (cabeçalho, menu, busca, atalhos)
├── compartilhado/  peças sem regra de negócio: rótulos, formatos, validadores, confirmação, rascunho, documentos
├── autenticacao/   entrar e criar conta
├── painel/  agenda/  clientes/  processos/  atividades/  financeiro/
├── notificacoes/  perfil/
└── configuracoes/  escritório, usuários, grupos e permissões, equipes, categorias, auditoria, dados
```

As 39 telas (rota, permissão, endpoints e situação) estão no [inventário de telas](docs/ux-ui/10-inventario-de-telas.md); como os padrões de UX viram código, em [09 – Implementação no Angular](docs/ux-ui/09-implementacao-angular.md). O `ng build` avisa que o bundle inicial (≈534 kB) passa do orçamento de 500 kB; o limite de erro é 1 MB.

## Convenções

- Nomes de pastas, componentes e serviços em **português**, minúsculas e sem acentos nos caminhos (ex.: `clientes/lista-de-clientes`), como no backend.
- O escritório (tenant) vem sempre do token JWT emitido pela API; o frontend nunca envia `tenant_id`.

## Fluxo de trabalho

Trabalho em branches (`feat/`, `fix/`, `chore/`...) com merge na `main` por pull request com o CI verde (`.github/workflows/ci.yml`: Prettier, `ng build` e `ng test`). Detalhes em `doc-mvp/07-codigo-e-desenvolvimento/fluxo-de-trabalho-git.md`.
