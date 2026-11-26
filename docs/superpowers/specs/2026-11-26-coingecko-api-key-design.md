# CoinGecko API key (Demo) — design

Data: 2026-11-26
Status: aprovado (design)

## Objetivo

Permitir configurar uma API key da CoinGecko (produto Demo) para o app inteiro,
sem expor a chave no navegador. Sem a chave, o app continua funcionando como
hoje (API pública, sem header).

## Decisões

- A chave é **do app**, única, configurada por variável de ambiente na Vercel.
- Produto **Demo**: base `https://api.coingecko.com/api/v3`, header
  `x-cg-demo-api-key`.
- A chave é **opcional**: ausente ⇒ requisições sem header (comportamento atual).
- Nada de chave por usuário, banco de dados ou tela de configuração.

## Problema atual

Três pontos chamam a CoinGecko:

1. `components/Painel.tsx` — preços em lote, no navegador.
2. `lib/util.ts` (`resolverId`) — busca de moeda, no navegador.
3. `app/api/chat/route.ts` — preços, no servidor.

Os dois primeiros rodam no cliente; colocar a chave ali a exporia no bundle.
Por isso as chamadas de cliente passam a usar rotas internas do Next.

## Arquitetura

### `lib/coingecko.ts` (server-only)

Helper único, sem dependências de UI:

- `precos(ids: string[]): Promise<Response>` — chama
  `/simple/price?ids=<ids>&vs_currencies=brl`.
- `buscar(termo: string): Promise<Response>` — chama
  `/search?query=<termo>`.

Regras:

- Base fixa `https://api.coingecko.com/api/v3`.
- Se `process.env.COINGECKO_API_KEY` existir e não for vazia, adiciona
  `x-cg-demo-api-key`.
- Repassa o `Response` da CoinGecko sem reinterpretar o corpo.

### Rotas internas

- `GET /api/coingecko/prices?ids=bitcoin,ethereum`
  - valida `ids` (lista não vazia, caracteres `[a-z0-9-]`), chama `precos`.
  - devolve o corpo e o status da CoinGecko, sem reinterpretar.
- `GET /api/coingecko/search?query=btc`
  - valida `query` (não vazio, tamanho máximo), chama `buscar`.
  - devolve o corpo e o status da CoinGecko, sem reinterpretar.

Rotas fixas em vez de proxy genérico para limitar superfície de abuso e manter
a cota presa às operações que o app realmente usa.

### Consumidores

- `components/Painel.tsx`: `fetch('/api/coingecko/prices?ids=...')`.
- `lib/util.ts` (`resolverId`): `fetch('/api/coingecko/search?query=...')`.
- `app/api/chat/route.ts`: usa `precos()` do helper no lugar dos dois `fetch`
  diretos.

Formato de resposta e tratamento de erro existentes são preservados.

## Configuração

- `COINGECKO_API_KEY` — sensitive, ambientes production e preview.
  Documentada no `README.md`.
- Nenhuma migration; nenhuma tabela nova.

## Erros e limites

- CoinGecko 401/429/5xx: a rota interna devolve o mesmo status; a UI mantém as
  mensagens atuais (ex.: `CoinGecko indisponível (HTTP 429)`).
- `ids`/`query` inválidos: `400` com mensagem curta.
- Sem cache novo nesta entrega (comportamento atual preservado).

## Testes

- `npm run build`.
- Manual sem `COINGECKO_API_KEY`: atualização de preços e busca de moeda
  continuam funcionando.
- Manual com chave configurada: requisições passam a levar o header (verificar
  que a CoinGecko não responde 401).
- Nenhuma chamada `api.coingecko.com` resta em componente de cliente.

## Fora de escopo

- Produto Pro (`pro-api.coingecko.com` / `x-cg-pro-api-key`).
- Chave por usuário.
- Cache/rate limiting próprio.
