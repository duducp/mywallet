# AGENTS.md — MyWallet

Instruções para agentes que trabalharem neste repositório. Vale para qualquer
ferramenta (OpenCode, Claude Code, Codex, Cursor etc.).

## Visão geral

App web de controle de carteira de criptomoedas, em português (pt-BR):

- Login e dados por usuário via Supabase Auth
- Lançamentos de compra/venda, cotações atuais e cálculo de lucro/prejuízo
- Assistente de IA que registra lançamentos, consulta carteira e busca preços
- UI mobile-first, sem framework de CSS (classes próprias em `app/globals.css`)

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind **não** é usado; todo estilo está em `app/globals.css`
- `@supabase/supabase-js` para auth e dados
- `lucide-react` para ícones
- DeepSeek (API compatível com OpenAI) no assistente
- CoinGecko (produto Demo) para preços

## Comandos

```sh
npm install
npm run dev      # http://localhost:3000
npm run build    # build de produção (é a principal verificação)
npm run start    # serve o build
```

Não há suíte de testes nem script de lint configurado. Antes de finalizar
qualquer mudança, rode:

```sh
npx tsc --noEmit
npm run build
```

Para páginas/rotas, confira que a lista do build inclui a rota esperada.

## Estrutura

```
app/
  page.tsx                 login + painel (client)
  layout.tsx               metadata e <html lang="pt-BR">
  assistente/page.tsx      chat em tela cheia
  conta/page.tsx           troca de senha
  nova/page.tsx            novo lançamento
  editar/[id]/page.tsx     editar lançamento
  cotacao/[simbolo]/page.tsx  atualizar cotação
  redefinir-senha/page.tsx
  globals.css              todo o CSS
  api/chat/route.ts        assistente (DeepSeek + ferramentas)
  api/coingecko/           proxies server-side de preços/busca
components/
  Login.tsx  Painel.tsx  Chat.tsx  ChatBlocos.tsx
  FormLancamento.tsx  FormCotacao.tsx  CampoData.tsx  IconeCripto.tsx
lib/
  supabase.ts    cliente, tipos e helpers de dados (inclui `brl`)
  carteira.ts    cálculo de posições, saldo, lucro e realizado
  cache.ts       cache em memória das telas de cadastro
  coingecko.ts   helper server-only da CoinGecko
  chat-blocos.ts tipos dos blocos de UI do chat
  useSessao.ts   guarda de sessão no cliente
  util.ts        formatação, moedas conhecidas, resolverId (cliente)
docs/superpowers/specs|plans  designs e planos de features não triviais
```

## Deploy

- Vercel, projeto `mywallet` (time `duducp`)
- Produção: `https://mywallet-duducp.vercel.app` e `mywallet-blush-five.vercel.app`
- Repositório: `duducp/mywallet`, produção na branch `main`
- **Push na `main` dispara deploy automático.** Root Directory vazio (o app está
  na raiz do repo)
- Node na Vercel: 26.x; local: 24.x funciona
- Não há ambiente de staging; mudanças vão direto para produção no merge

## Variáveis de ambiente

| Variável | Onde | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | build + browser | URL do projeto Supabase (tem fallback no `next.config.mjs`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | build + browser | chave publishable (tem fallback) |
| `DEEPSEEK_API_KEY` | servidor | `/api/chat` (sensitive na Vercel) |
| `DEEPSEEK_BASE_URL` | servidor | opcional, padrão `https://api.deepseek.com` |
| `DEEPSEEK_MODEL` | servidor | opcional, padrão `deepseek-flash` |
| `COINGECKO_API_KEY` | servidor | opcional; header `x-cg-demo-api-key` |

Regras:

- `NEXT_PUBLIC_*` é público por definição; nunca coloque segredo ali.
- Chaves de DeepSeek/CoinGecko só no servidor (`route.ts`/`lib/coingecko.ts`).
- Não hardcode novos segredos; use env vars.
- Não peça nem imprima valores de chaves em conversas/logs.

## Dados (Supabase)

Tabelas usadas: `lancamentos`, `cotacoes_atuais` e `uso_assistente`
(telemetria/limites do assistente). O app assume RLS protegendo por `user_id`.

## Convenções de código

- Texto de UI e mensagens em pt-BR, com acentuação
- Componentes interativos com `'use client'` no topo
- Estilo sempre em `app/globals.css`; siga as classes existentes
  (`card`, `stat`, `tabela`, `pagina`, `rodape-acoes`, `chat`, `chat-bloco`)
- Ícones via `lucide-react`
- Formatação: `brl` (moeda) e `fmtQtd` (quantidade); comparar saldo com `EPS`
- Commits no formato Conventional Commits (`feat:`, `fix:`, `refactor:`,
  `style:`, `docs:`, `chore:`), em inglês, imperativo, ≤72 caracteres
- Commits pequenos e focados; não misture refactor com feature

## Assistente (chat)

- `POST /api/chat` recebe `{ hoje, imagem?, messages }` e responde
  `{ resposta, mudou, ui? }`
- Ferramentas: `registrar_compra`, `registrar_venda`, `atualizar_cotacao`,
  `atualizar_precos`, `consultar_preco`, `consultar_carteira`, `fora_do_escopo`
- `ui` é uma lista de blocos tipados (`carteira`, `cotacoes`, `lancamento`)
  definidos em `lib/chat-blocos.ts`; os dados vêm das ferramentas no servidor
- **Nunca** renderize HTML/markup gerado pelo modelo (`dangerouslySetInnerHTML`
  é proibido)
- O `ui` não volta para o modelo; o histórico enviado à IA é só
  `{ role, content }`
- O mesmo `Chat` roda no painel lateral e em `/assistente` (prop `pagina`)

## CoinGecko

- Todas as chamadas passam por `lib/coingecko.ts` (server-only)
- Componentes de cliente usam `/api/coingecko/prices` e
  `/api/coingecko/search`; não chame `api.coingecko.com` no browser
- A chave é opcional: sem ela, as chamadas seguem sem header
- A CoinGecko não valida a chave em `/simple/price` (só em `/ping`)

## Segurança

- Nunca commite `.env`, tokens ou chaves
- Não use `service_role` no cliente
- Não exponha dados de um usuário para outro: sempre filtrar por `user_id`/RLS
- Não remova as proteções de SSO da Vercel sem pedido explícito

## Workflow para features não triviais

- Há specs e planos em `docs/superpowers/specs/` e `docs/superpowers/plans/`
- Para mudanças maiores, registre o design/plano antes de implementar
- Verifique com `tsc` + `build` e teste manual das rotas afetadas antes do push
- O projeto não tem testes automatizados; não invente um framework sem alinhar
