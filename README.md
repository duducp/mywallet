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

Build de produção:

```sh
npm run build   # build de produção
```

## Variáveis de ambiente

O código lê:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `DEEPSEEK_API_KEY`
- `DEEPSEEK_BASE_URL` (opcional, padrão `https://api.deepseek.com`)
- `DEEPSEEK_MODEL` (opcional, padrão `deepseek-flash`)
- `COINGECKO_API_KEY` (opcional, produto Demo; sem ela o app usa a API pública)

`next.config.mjs` traz a URL do Supabase e a chave publishable (pública por
natureza) como fallback; as demais precisam vir de env vars.

## Estrutura

```
app/          rotas (/, carteira, analise, detalhes, conta, contas, nova,
              editar/[id], redefinir-senha, adicionar-conta, usuarios,
              assistente, api/chat, api/coingecko)
components/   por domínio: auth, shell, inicio, carteira, finance, analysis,
              details, chat, conta; primitivos em ui e BoardUI em base
lib/          dados (supabase, *-data, use-*), regras do app e formatação
supabase/functions/_shared/dominio
              regras compartilhadas entre o app e as Edge Functions
```
