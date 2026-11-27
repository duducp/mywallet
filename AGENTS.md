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

- Todas as chamadas do app passam por `lib/coingecko.ts` (server-only)
- Componentes de cliente usam `/api/coingecko/prices` e
  `/api/coingecko/search`; não chame `api.coingecko.com` no browser
- A chave é opcional: sem ela, as chamadas seguem sem header
- A CoinGecko não valida a chave em `/simple/price` (só em `/ping`)
- Preços globais ficam em `public.precos_mercado` e são atualizados a cada
  5 min por `pg_cron` + `pg_net` (funções `solicitar_precos_mercado` e
  `processar_precos_mercado`; script em `scripts/precos-cron.sql`).
  A cotação manual do usuário (`cotacoes_atuais`) tem precedência sobre a global.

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

<!-- boardui:rules:start -->
# BoardUI design rules

This project uses BoardUI (React + Tailwind CSS v4, source-owned components under `components/`). These rules always apply when writing UI code. MCP tools are on demand; these rules are not optional context.

## Components first

- Before hand-building any UI element, check for an installed BoardUI component under `components/base/` and `components/application/`, and prefer it.
- Missing a component? Install it (BoardUI MCP `install_components`, or `npx boardui@latest add <name>`) instead of writing a lookalike.
- Import through the `@/` alias, e.g. `import { Button } from "@/components/base/buttons/button"`.

## Color: semantic tokens only

- Never use raw palette classes (`text-gray-500`, `bg-white`, `border-neutral-200`) or hex/oklch literals. Every color rides a BoardUI semantic token, which also makes dark mode automatic.
- Text: `text-text-primary`, `text-text-secondary`, `text-text-tertiary`, `text-text-placeholder`, errors `text-text-error-primary`.
- Surfaces: `bg-background-primary-default`, `bg-background-secondary-default` / `-hover`, `bg-background-tertiary-default`, page ground `bg-background-full`.
- Borders: `border-border-button-default` / `-hover`, hairlines `border-separator-border`, tables `border-border-table`, errors `border-border-error-default`.
- Icons: `text-foreground-icon-primary` through `text-foreground-icon-quaternary`.
- Charts: the `chart-1` … `chart-5` tokens (plus `-active` variants). CTAs and selection states: the `accent-50` … `accent-950` ramp.
- Dark mode flips tokens via the `.dark` class on `<html>`. Do not write `dark:` overrides with raw colors; if a token pair looks wrong in dark mode, pick a different token, not a literal.

## Typography: composite utilities only

- Use BoardUI's composite type utilities: `text-title-1-medium`, `text-title-2-medium`, `text-title-3-semibold`, `text-headline-medium`, `text-body-medium`, `text-body-regular`, `text-body-2-*`, `text-caption-1-semibold`, and friends. Each sets size, weight, line-height, and letter-spacing together.
- Never rebuild type by stacking `text-sm font-medium leading-5`; if a style seems missing, look in `styles/typography.css` before inventing one.

## Spacing and shape

- Stay on Tailwind's spacing scale (`gap-2`, `p-4`, `mt-6`); prefer flex/grid `gap` over per-child margins. Arbitrary values (`p-[13px]`) only when matching an existing BoardUI component exactly.
- Cards and panels: `rounded-3xl` with `border-border-button-default`. Inputs and menu rows: `rounded-md` to `rounded-xl`. Pills: `rounded-full`.

## Mechanics

- Direction: wrap the app (or a mixed-language region) in `DirectionProvider` from `@/components/foundations/direction/direction`, with an explicit BCP 47 `locale` (`ar`, `he`, `en-US`, `zh-CN`). Set matching `lang` and `dir` on `<html>` for full-app RTL. CSS `dir` alone does not configure React Aria keyboard navigation or portal placement. Use `useDirection()` for custom interactions and put its value on custom portal roots.
- Use logical styles: `ms`/`me`, `ps`/`pe`, `start`/`end`, `text-start`/`text-end`, `border-s`/`border-e`, `rounded-s`/`rounded-e`, and inline logical CSS properties. Mirror navigation/disclosure glyphs and horizontal drawer motion in RTL. Preserve physical coordinates for measured geometry, charts, canvas, and decorative art. Keep code, OTP digits, email addresses and URLs in explicit LTR regions; isolate mixed text with `<bdi>` or `dir="auto"`. Translating labels and formatting application data is separate from layout direction. See https://www.boardui.com/rtl.

- Internal vertical scroll regions must soften the top edge with a progressive blur and surface fade once scrolled, rather than sharply clipping content. Keep headers outside the scroll region. Use a stationary, `pointer-events-none`, `aria-hidden` overlay in a relative wrapper: a 24px masked 1px backdrop blur, a 16px masked 4px backdrop blur, and a gradient from the enclosing semantic surface token to transparent. Ramp each layer's opacity from 0 to 1 over the first 24px of scrolling; keep it invisible at scrollTop 0. Apply opacity to the individual layers, never the overlay parent (a translucent parent creates a backdrop root and can break blur at normal browser zoom). Verify top/reset, overflow, light/dark mode, and 100% zoom; preserve keyboard scrolling and do not blur the whole content area. The `scroll-fade` registry item ships this recipe as `ScrollFade` + `useScrollFade` (`@/components/foundations/scroll-fade/scroll-fade`); reuse it rather than rebuilding the layers.

- Merge classes with `cx()` from `@/utils/cx` (tailwind-merge aware of BoardUI's composite text styles). No string concatenation, no plain `clsx`.
- Icons come from `@remixicon/react`, passed as component references (`leadingIcon={RiAddLine}`), not rendered elements.
- Form components build on `react-aria-components`; extend the installed BoardUI form components rather than raw `<input>`/`<select>`.
- Focus states: `outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring`.

When unsure about a token, a component's API, or working example code, ask the BoardUI MCP server: `get_theme`, `get_component`, `get_usage_examples`.
<!-- boardui:rules:end -->
