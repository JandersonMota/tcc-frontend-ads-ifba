// Baixa a especificação OpenAPI do backend (SpringDoc) para openapi/juridora-api.json,
// formatada e com ordem estável, para o diff mostrar só o que mudou na API.
// Uso: npm run api:atualizar [-- <url>] (padrão: http://localhost:8080/v3/api-docs).
import { writeFile } from 'node:fs/promises';

const url = process.argv[2] ?? 'http://localhost:8080/v3/api-docs';
const destino = new URL('../openapi/juridora-api.json', import.meta.url);

const resposta = await fetch(url);
if (!resposta.ok) {
  console.error(`Falha ao baixar ${url}: HTTP ${resposta.status}`);
  process.exit(1);
}
const especificacao = await resposta.json();
// O servidor gerado ("http://localhost:8080") sai: o cliente usa caminhos relativos (/api),
// atendidos pelo proxy do ng serve e, em produção, pelo mesmo domínio.
delete especificacao.servers;

const ordenar = (valor) =>
  Array.isArray(valor)
    ? valor.map(ordenar)
    : valor && typeof valor === 'object'
      ? Object.fromEntries(
          Object.keys(valor)
            .sort()
            .map((chave) => [chave, ordenar(valor[chave])]),
        )
      : valor;

await writeFile(destino, JSON.stringify(ordenar(especificacao), null, 2) + '\n');
console.log(`Especificação salva em openapi/juridora-api.json (${url}).`);
