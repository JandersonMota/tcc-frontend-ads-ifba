# Juridora – Frontend

Interface web do **Juridora**, sistema de gestão jurídica SaaS multi-tenant para escritórios de advocacia (MVP do TCC de Análise e Desenvolvimento de Sistemas – IFBA).

- Backend (API REST): [`tcc-backend-ads-ifba`](https://github.com/JandersonMota/tcc-backend-ads-ifba)
- Documentação do MVP: [`tcc-ads-ifba`](https://github.com/JandersonMota/tcc-ads-ifba) (`doc-mvp/`)

## Tecnologias

| Item | Tecnologia |
|---|---|
| Framework | Angular 22 (componentes standalone) |
| Componentes visuais | Angular Material 22 (Material 3) |
| Estilos | SCSS |
| Testes | Vitest (`ng test`) |
| Node | 24 LTS (`.nvmrc`) |
| Formatação | Prettier |

Datas, números e moeda saem no padrão brasileiro (`LOCALE_ID` `pt-BR`, moeda `BRL`).

## Pré-requisitos

- Node 24 LTS. Com o nvm-windows: `nvm install 24` e `nvm use 24` (em terminal de administrador).
- A API rodando em `localhost:8080`. No repositório do backend:
  `docker compose -f docker/docker-compose.yml --profile api up -d --build`.

## Comandos

```bash
npm ci            # instala as dependências do package-lock.json
npm start         # ng serve em http://localhost:4200 (com proxy para a API)
npm run build     # build de produção em dist/
npm test          # testes (Vitest); no CI: npx ng test --watch=false
npx prettier --write "src/**/*.{ts,html,scss}"   # formata o código
```

O `ng serve` encaminha tudo o que começa com `/api` para `http://localhost:8080` (`proxy.conf.json`): o navegador só fala com a origem do frontend, sem configurar CORS no desenvolvimento.

## Convenções

- Nomes de pastas, componentes e serviços em **português**, minúsculas e sem acentos nos caminhos (ex.: `clientes/lista-de-clientes`), como no backend.
- O escritório (tenant) vem sempre do token JWT emitido pela API; o frontend nunca envia `tenant_id`.

## Fluxo de trabalho

Trabalho em branches (`feat/`, `fix/`, `chore/`...) com merge na `main` por pull request com o CI verde (`.github/workflows/ci.yml`: Prettier, `ng build` e `ng test`). Detalhes em `doc-mvp/07-codigo-e-desenvolvimento/fluxo-de-trabalho-git.md`.
