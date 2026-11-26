# CoinGecko API Key Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir configurar `COINGECKO_API_KEY` (Demo) no servidor, com todas as chamadas à CoinGecko passando por código server-side e sem expor a chave no navegador.

**Architecture:** Um helper server-only (`lib/coingecko.ts`) centraliza `precos`, `buscar` e a resolução de id, adicionando o header `x-cg-demo-api-key` quando a env existe. Duas rotas internas (`/api/coingecko/prices` e `/api/coingecko/search`) atendem os componentes de cliente, que deixam de chamar a CoinGecko direto.

**Tech Stack:** Next.js 15 App Router, TypeScript, Supabase. Sem framework de testes no repo — verificação por `next build` e chamadas HTTP reais às rotas.

**Spec:** `docs/superpowers/specs/2026-11-26-coingecko-api-key-design.md`

---

## File Structure

- Create: `lib/coingecko.ts` — helper server-only (base URL, header, `precos`, `buscar`, `resolverIdNoServidor`).
- Create: `app/api/coingecko/prices/route.ts` — proxy de preços com validação de `ids`.
- Create: `app/api/coingecko/search/route.ts` — proxy de busca com validação de `query`.
- Modify: `lib/util.ts` — extrai `escolherId` e troca a URL de busca para a rota interna.
- Modify: `app/api/chat/route.ts` — usa `precos` e `resolverIdNoServidor`; remove `fetch` direto.
- Modify: `components/Painel.tsx` — usa `/api/coingecko/prices`.
- Modify: `README.md` — documenta `COINGECKO_API_KEY`.

---

### Task 1: Helper server-side da CoinGecko

**Files:**
- Create: `lib/coingecko.ts`
- Modify: `lib/util.ts:56-69`

- [ ] **Step 1: Extrair `escolherId` em `lib/util.ts`**

Substitua o bloco atual de `resolverId` por:

```ts
type BuscaCoinGecko = { coins?: { id?: string; symbol?: string }[] };

// Extrai o id da moeda cujo símbolo bate exatamente (ex.: BTC -> bitcoin).
export function escolherId(json: BuscaCoinGecko, simbolo: string): string | null {
  const achado = (json.coins ?? []).find((c) => c.symbol?.toUpperCase() === simbolo);
  return achado?.id ?? null;
}

export async function resolverId(o: { coingecko_id: string | null; simbolo: string }): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const simbolo = o.simbolo.toUpperCase();
  if (MOEDAS[simbolo]) return MOEDAS[simbolo].id;
  try {
    const r = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(simbolo)}`);
    if (!r.ok) return null;
    return escolherId(await r.json(), simbolo);
  } catch {
    return null;
  }
}
```

(Esta task mantém a URL absoluta de propósito; a troca para rota interna é a Task 4.)

- [ ] **Step 2: Criar `lib/coingecko.ts`**

```ts
import { MOEDAS, escolherId } from '@/lib/util';

const BASE = 'https://api.coingecko.com/api/v3';

function cabecalhos(): Record<string, string> {
  const chave = process.env.COINGECKO_API_KEY?.trim();
  return chave ? { 'x-cg-demo-api-key': chave } : {};
}

function pegar(caminho: string): Promise<Response> {
  return fetch(`${BASE}${caminho}`, { headers: cabecalhos(), cache: 'no-store' });
}

export function precos(ids: string[]): Promise<Response> {
  const lista = [...new Set(ids)].map(encodeURIComponent).join(',');
  return pegar(`/simple/price?ids=${lista}&vs_currencies=brl`);
}

export function buscar(termo: string): Promise<Response> {
  return pegar(`/search?query=${encodeURIComponent(termo)}`);
}

// Versão de servidor: fala com a CoinGecko direto, levando a API key.
export async function resolverIdNoServidor(o: { coingecko_id: string | null; simbolo: string }): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const simbolo = o.simbolo.toUpperCase();
  if (MOEDAS[simbolo]) return MOEDAS[simbolo].id;
  try {
    const r = await buscar(simbolo);
    if (!r.ok) return null;
    return escolherId(await r.json(), simbolo);
  } catch {
    return null;
  }
}
```

- [ ] **Step 3: Verificar compilação**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 4: Commit**

```bash
git add lib/coingecko.ts lib/util.ts
git commit -m "feat: add server-side CoinGecko helper"
```

---

### Task 2: Rota interna de preços

**Files:**
- Create: `app/api/coingecko/prices/route.ts`

- [ ] **Step 1: Criar a rota**

```ts
import { NextResponse } from 'next/server';
import { precos } from '@/lib/coingecko';

const ID_VALIDO = /^[a-z0-9-]+$/i;

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!ids.length || ids.length > 250 || ids.some((id) => !ID_VALIDO.test(id))) {
    return NextResponse.json({ error: 'ids inválidos' }, { status: 400 });
  }

  try {
    const r = await precos(ids);
    return new NextResponse(await r.text(), {
      status: r.status,
      headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' },
    });
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add app/api/coingecko/prices/route.ts
git commit -m "feat: add CoinGecko prices proxy route"
```

---

### Task 3: Rota interna de busca

**Files:**
- Create: `app/api/coingecko/search/route.ts`

- [ ] **Step 1: Criar a rota**

```ts
import { NextResponse } from 'next/server';
import { buscar } from '@/lib/coingecko';

const MAX_TERMO = 100;

export async function GET(req: Request) {
  const termo = (new URL(req.url).searchParams.get('query') ?? '').trim();

  if (!termo || termo.length > MAX_TERMO) {
    return NextResponse.json({ error: 'query inválida' }, { status: 400 });
  }

  try {
    const r = await buscar(termo);
    return new NextResponse(await r.text(), {
      status: r.status,
      headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' },
    });
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add app/api/coingecko/search/route.ts
git commit -m "feat: add CoinGecko search proxy route"
```

---

### Task 4: Atualizar consumidores

**Files:**
- Modify: `app/api/chat/route.ts:4,198,202,307,315`
- Modify: `components/Painel.tsx:206`
- Modify: `lib/util.ts:69`

- [ ] **Step 1: Trocar imports e chamadas no chat**

No topo de `app/api/chat/route.ts`, troque:

```ts
import { MOEDAS, resolverId } from '@/lib/util';
```

por:

```ts
import { MOEDAS } from '@/lib/util';
import { precos as precosCoinGecko, resolverIdNoServidor } from '@/lib/coingecko';
```

O alias evita colisão com a variável local `precos` (JSON da CoinGecko) já usada na rota.

Nas duas ocorrências, troque `await resolverId(` por `await resolverIdNoServidor(`.

Troque a linha de preço da ferramenta `consultar_preco`:

```ts
const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${[...new Set(ids.values())].join(',')}&vs_currencies=brl`);
```

por:

```ts
const r = await precosCoinGecko([...new Set(ids.values())]);
```

Troque a linha de preço da ferramenta de atualização:

```ts
const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${lista.join(',')}&vs_currencies=brl`);
```

por:

```ts
const r = await precosCoinGecko(lista);
```

- [ ] **Step 2: Trocar a URL no Painel**

Em `components/Painel.tsx`, troque:

```ts
const resp = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${idsUnicos.join(',')}&vs_currencies=brl`);
```

por:

```ts
const resp = await fetch(`/api/coingecko/prices?ids=${encodeURIComponent(idsUnicos.join(','))}`);
```

- [ ] **Step 3: Trocar a URL em `lib/util.ts`**

Troque:

```ts
const r = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(simbolo)}`);
```

por:

```ts
const r = await fetch(`/api/coingecko/search?query=${encodeURIComponent(simbolo)}`);
```

- [ ] **Step 4: Confirmar que não sobrou chamada direta no cliente**

Run: `grep -rn "api.coingecko.com" app components lib`
Expected: apenas `lib/coingecko.ts` (nenhum arquivo em `components/`).

- [ ] **Step 5: Verificar tipos e build**

Run: `npx tsc --noEmit && npm run build`
Expected: compila as 8 rotas, incluindo `/api/coingecko/prices` e `/api/coingecko/search`.

- [ ] **Step 6: Commit**

```bash
git add app/api/chat/route.ts components/Painel.tsx lib/util.ts
git commit -m "refactor: route CoinGecko calls through server"
```

---

### Task 5: Documentação e verificação manual

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Documentar a variável no README**

Na seção "Variáveis de ambiente", adicione:

```md
- `COINGECKO_API_KEY` (opcional, produto Demo; sem ela o app usa a API pública)
```

- [ ] **Step 2: Testar as rotas sem chave**

Run: `npm run dev` (deixe rodando) e, em outro terminal:

```bash
curl -s "http://localhost:3000/api/coingecko/prices?ids=bitcoin" | head -c 200
curl -s "http://localhost:3000/api/coingecko/search?query=btc" | head -c 300
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/coingecko/prices?ids="
```

Expected:
- preços: JSON começando com `{"bitcoin":{"brl":`
- busca: JSON contendo `"id":"bitcoin"`
- ids vazio: `400`

- [ ] **Step 3: Verificar que a chave é aplicada**

A CoinGecko **não valida** a chave em `/simple/price` (retorna `200` mesmo com
chave inválida), então o teste é instrumental:

1. Adicione temporariamente em `cabecalhos()`:
   `console.log('[coingecko] header:', chave ? 'x-cg-demo-api-key' : 'nenhum');`
2. Rode: `PORT=3102 COINGECKO_API_KEY=chave_invalida npm run dev`
3. Chame: `curl -s -o /dev/null "http://localhost:3102/api/coingecko/prices?ids=bitcoin"`
4. Expected no log: `[coingecko] header: x-cg-demo-api-key`
5. Remova o `console.log` e pare o dev.

Depois rode sem a variável e confirme que os preços continuam carregando.

- [ ] **Step 4: Commit e push**

```bash
git add README.md
git commit -m "docs: document CoinGecko API key"
git push origin main
```

Expected: push dispara deploy na Vercel; conferir `READY`.

---

## Notas de execução

- Não commitar `opencode.json` (config local, já rastreado no commit `0ecd12a`, mas sem alterações pendentes).
- A chave em produção deve ser criada depois como env `COINGECKO_API_KEY` (sensitive, production + preview). O código funciona sem ela.
- Nenhuma migration de banco.
