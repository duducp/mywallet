# mywallet

App Next.js de controle de carteira de criptomoedas.

- Projeto Vercel: `mywallet` (`prj_u9zNfrGDbioCaX83OzEfytnztptl`, time `duducp`)
- Repositório: `duducp/mywallet` (production branch `main`)
- Aliases de produção: `mywallet-duducp.vercel.app`, `mywallet-blush-five.vercel.app`

## Origem do código

Os 24 arquivos-fonte vieram do deployment `dpl_2NapTgc3CHr6LxLDyRfDUZz5VXxS`
da Vercel, baixados pela API oficial (`GET /v8/deployments/{id}/files/{fileId}`)
e conferidos por SHA-1 contra o `uid` de cada arquivo do deployment (24/24,
zero divergências). Depois foram movidos de `src/` para a raiz do repositório,
para dispensar configuração de Root Directory na Vercel.

## Rodando

```sh
npm install
npm run dev
```

Build verificado localmente com Node 24.22.1 / npm 11.19.1:

```sh
npm run build   # ✓ compilou, 8 rotas
```

## Variáveis de ambiente

O código lê:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `DEEPSEEK_API_KEY`
- `DEEPSEEK_BASE_URL` (opcional, padrão `https://api.deepseek.com`)
- `DEEPSEEK_MODEL` (opcional, padrão `deepseek-flash`)
- `COINGECKO_API_KEY` (opcional, produto Demo; sem ela o app usa a API pública)
- `SUPABASE_SERVICE_ROLE_KEY` (usada só pelo cron de preços)
- `CRON_SECRET` (protege o endpoint do cron)

`next.config.mjs` traz a URL do Supabase e a chave publishable (pública por
natureza) como fallback; as demais precisam vir de env vars.

## Estrutura

```
app/          rotas (/, conta, nova, editar/[id], cotacao/[simbolo],
              redefinir-senha, api/chat)
components/   Login, Painel, Chat, FormLancamento, FormCotacao, CampoData,
              IconeCripto
lib/          supabase, carteira, cache, util, useSessao
```
