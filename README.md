# mywallet (código do deployment da Vercel)

Snapshot completo dos arquivos-fonte do deployment de produção da Vercel.

- Projeto: `mywallet` (`prj_u9zNfrGDbioCaX83OzEfytnztptl`, time `duducp`)
- Deployment: `dpl_2NapTgc3CHr6LxLDyRfDUZz5VXxS` (`READY`, produção, 2026-11-26 11:11 UTC)
- Aliases: `mywallet-duducp.vercel.app`, `mywallet-blush-five.vercel.app`
- Origem: upload via CLI/API (o projeto **não** está conectado ao GitHub; não há commit associado)

Todos os 24 arquivos-fonte foram baixados pela API oficial
(`GET /v8/deployments/{id}/files/{fileId}`), com o conteúdo conferido por SHA-1
contra o `uid` do deployment (24/24, zero divergências).

O projeto Next.js fica na subpasta `src/` — era o *Root Directory* na Vercel.

## Rodando

```sh
cd src
npm install
npm run dev
```

Build verificado localmente com Node 24.22.1 / npm 11.19.1:

```sh
cd src && npm run build   # ✓ compilou, 8 rotas
```

## Variáveis de ambiente

O código lê:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `DEEPSEEK_API_KEY`
- `DEEPSEEK_BASE_URL` (opcional, padrão `https://api.deepseek.com`)
- `DEEPSEEK_MODEL` (opcional, padrão `deepseek-flash`)
- `SUPABASE_SECRET_KEY` (usada no servidor)

`src/next.config.mjs` traz a URL do Supabase e a chave publishable (pública por
natureza) como fallback; as demais precisam vir de env vars.

## Diferenças em relação ao deployment

- `package-lock.json`, `next-env.d.ts`, `node_modules/` e `.next/` foram gerados
  localmente pelo `npm install`/`npm run build`; não existiam no snapshot.
- Nada mais foi alterado no código baixado.
