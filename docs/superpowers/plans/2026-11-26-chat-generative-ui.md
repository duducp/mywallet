# UI Generativa no Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o assistente devolver blocos tipados (`carteira`, `cotacoes`, `lancamento`) e renderizá-los no chat com ações rápidas, sem HTML gerado pelo modelo.

**Architecture:** As ferramentas do `/api/chat` passam a anexar `ui?: Bloco[]` aos resultados; o `POST` acumula e devolve junto de `resposta`. O `Chat` guarda os blocos na mensagem e renderiza um componente dedicado, que dispara navegação ou uma nova mensagem.

**Tech Stack:** Next.js 15 App Router, TypeScript, CSS global, Supabase. Sem framework de testes — verificação por `tsc`, `next build` e roteiro manual.

**Spec:** `docs/superpowers/specs/2026-11-26-chat-generative-ui-design.md`

---

## File Structure

- Create: `lib/chat-blocos.ts` — tipos `Bloco`/`PosicaoBloco` (sem runtime).
- Modify: `app/api/chat/route.ts` — `Resultado.ui`, blocos por ferramenta, acúmulo no POST.
- Create: `components/ChatBlocos.tsx` — renderização e ações dos blocos.
- Modify: `components/Chat.tsx` — `Msg.ui`, render do componente, `useRouter`.
- Modify: `app/globals.css` — estilos `.chat-bloco`.

---

### Task 1: Tipos dos blocos

**Files:**
- Create: `lib/chat-blocos.ts`

- [ ] **Step 1: Criar o arquivo de tipos**

```ts
export type PosicaoBloco = {
  simbolo: string;
  plataforma: string;
  saldo: number;
  valorAtual: number | null;
  lucro: number | null;
  lucroPct: number | null;
};

export type Bloco =
  | { tipo: 'carteira'; posicoes: PosicaoBloco[]; realizado: number }
  | { tipo: 'cotacoes'; itens: { simbolo: string; preco: number | null }[] }
  | {
      tipo: 'lancamento';
      operacao: 'compra' | 'venda';
      simbolo: string;
      plataforma: string;
      data: string;
      quantidade: number;
      valor: number;
      cotacao: number;
    };
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add lib/chat-blocos.ts
git commit -m "feat: add chat block types"
```

---

### Task 2: Blocos de leitura no servidor

**Files:**
- Modify: `app/api/chat/route.ts:4,26,176-189,205-208,390-435`

- [ ] **Step 1: Importar o tipo e ampliar `Resultado`**

Depois dos imports existentes, adicione:

```ts
import type { Bloco } from '@/lib/chat-blocos';
```

Troque:

```ts
type Resultado = { texto: string; mudou?: boolean };
```

por:

```ts
type Resultado = { texto: string; mudou?: boolean; ui?: Bloco[] };
```

- [ ] **Step 2: Adicionar bloco em `consultar_carteira`**

Troque o `return` de `consultar_carteira`:

```ts
      return { texto: JSON.stringify({ posicoes_em_carteira: abertas, lucro_realizado_total: realizado, ultimos_lancamentos: ultimos }) };
```

por:

```ts
      return {
        texto: JSON.stringify({ posicoes_em_carteira: abertas, lucro_realizado_total: realizado, ultimos_lancamentos: ultimos }),
        ui: [{
          tipo: 'carteira',
          realizado,
          posicoes: abertas.map((p) => ({
            simbolo: p.simbolo,
            plataforma: p.plataforma,
            saldo: p.saldo,
            valorAtual: p.valor_atual,
            lucro: p.lucro,
            lucroPct: p.lucro_pct,
          })),
        }],
      };
```

- [ ] **Step 3: Adicionar bloco em `consultar_preco`**

Troque:

```ts
      return { texto: JSON.stringify(saida) };
```

por:

```ts
      return {
        texto: JSON.stringify(saida),
        ui: [{
          tipo: 'cotacoes',
          itens: Object.entries(saida).map(([simbolo, preco]) => ({ simbolo, preco })),
        }],
      };
```

- [ ] **Step 4: Acumular blocos no POST**

Troque:

```ts
  let mudou = false;
```

por:

```ts
  let mudou = false;
  const blocos: Bloco[] = [];
```

No laço de ferramentas, troque:

```ts
        const res = await executar(sb, uid, c.function.name, args, hoje);
        if (res.mudou) mudou = true;
        texto = res.texto;
```

por:

```ts
        const res = await executar(sb, uid, c.function.name, args, hoje);
        if (res.mudou) mudou = true;
        if (res.ui) blocos.push(...res.ui);
        texto = res.texto;
```

- [ ] **Step 5: Incluir `ui` nas respostas finais**

Troque:

```ts
      return Response.json({ resposta: String(m.content ?? '').trim() || 'Pronto.', mudou });
```

por:

```ts
      return Response.json({ resposta: String(m.content ?? '').trim() || 'Pronto.', mudou, ...(blocos.length ? { ui: blocos } : {}) });
```

Troque:

```ts
      return Response.json({ resposta: FORA_DO_ESCOPO, mudou });
```

por:

```ts
      return Response.json({ resposta: FORA_DO_ESCOPO, mudou, ...(blocos.length ? { ui: blocos } : {}) });
```

Troque:

```ts
  return Response.json({ resposta: 'Não consegui concluir. Tente de novo.', mudou });
```

por:

```ts
  return Response.json({ resposta: 'Não consegui concluir. Tente de novo.', mudou, ...(blocos.length ? { ui: blocos } : {}) });
```

- [ ] **Step 6: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 7: Commit**

```bash
git add app/api/chat/route.ts
git commit -m "feat: return UI blocks for read tools"
```

---

### Task 3: Blocos de escrita no servidor

**Files:**
- Modify: `app/api/chat/route.ts:233-236,278-281`

- [ ] **Step 1: Bloco de compra**

Troque o `return` de sucesso de `registrar_compra`:

```ts
      return {
        texto: `Compra registrada: ${simbolo} na ${plataforma} em ${data}. Valor R$ ${r2(c.valor)}, quantidade ${q8(c.qtd)}, cotacao R$ ${r2(c.cot)}.`,
        mudou: true,
      };
```

por:

```ts
      return {
        texto: `Compra registrada: ${simbolo} na ${plataforma} em ${data}. Valor R$ ${r2(c.valor)}, quantidade ${q8(c.qtd)}, cotacao R$ ${r2(c.cot)}.`,
        mudou: true,
        ui: [{
          tipo: 'lancamento',
          operacao: 'compra',
          simbolo,
          plataforma,
          data,
          quantidade: q8(c.qtd),
          valor: Number(r2(c.valor)),
          cotacao: q8(c.cot),
        }],
      };
```

- [ ] **Step 2: Bloco de venda**

Troque o `return` de sucesso de `registrar_venda`:

```ts
      return {
        texto: `Venda registrada: ${novo.quantidade} ${simbolo} na ${pos.plataforma} em ${data}. Recebido R$ ${r2(novo.valor)}, cotacao R$ ${r2(novo.cotacao)}, preco medio R$ ${r2(pos.medio)}, resultado R$ ${r2(lucro)}. Saldo restante: ${q8(pos.saldo - novo.quantidade)} ${simbolo}.`,
        mudou: true,
      };
```

por:

```ts
      return {
        texto: `Venda registrada: ${novo.quantidade} ${simbolo} na ${pos.plataforma} em ${data}. Recebido R$ ${r2(novo.valor)}, cotacao R$ ${r2(novo.cotacao)}, preco medio R$ ${r2(pos.medio)}, resultado R$ ${r2(lucro)}. Saldo restante: ${q8(pos.saldo - novo.quantidade)} ${simbolo}.`,
        mudou: true,
        ui: [{
          tipo: 'lancamento',
          operacao: 'venda',
          simbolo,
          plataforma: pos.plataforma,
          data,
          quantidade: novo.quantidade,
          valor: novo.valor,
          cotacao: novo.cotacao,
        }],
      };
```

- [ ] **Step 3: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 4: Commit**

```bash
git add app/api/chat/route.ts
git commit -m "feat: return UI blocks for write tools"
```

---

### Task 4: Componente de renderização dos blocos

**Files:**
- Create: `components/ChatBlocos.tsx`

- [ ] **Step 1: Criar o componente**

```tsx
'use client';

import type { Bloco } from '@/lib/chat-blocos';
import { brl } from '@/lib/supabase';
import { fmtQtd } from '@/lib/util';

type Props = {
  blocos: Bloco[];
  onAcao: (texto: string) => void;
  onNavegar: (destino: string) => void;
  ocupado: boolean;
};

export default function ChatBlocos({ blocos, onAcao, onNavegar, ocupado }: Props) {
  return (
    <>
      {blocos.map((b, i) => {
        if (b.tipo === 'carteira') {
          return (
            <div key={i} className='chat-bloco'>
              <div className='chat-bloco-topo'>
                <strong>Carteira</strong>
                <span>Realizado: {brl(b.realizado)}</span>
              </div>
              <div className='tabela'>
                <table>
                  <thead>
                    <tr><th>Ativo</th><th>Plataforma</th><th>Saldo</th><th>Valor</th><th>Lucro</th></tr>
                  </thead>
                  <tbody>
                    {b.posicoes.map((p) => (
                      <tr key={`${p.simbolo}-${p.plataforma}`}>
                        <td>{p.simbolo}</td>
                        <td>{p.plataforma}</td>
                        <td>{fmtQtd(p.saldo)}</td>
                        <td>{brl(p.valorAtual)}</td>
                        <td className={p.lucro == null ? '' : p.lucro >= 0 ? 'lucro' : 'prejuizo'}>{brl(p.lucro)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className='chat-bloco-acoes'>
                <button className='sec' disabled={ocupado} onClick={() => onAcao('Atualize os preços de todos os ativos em carteira')}>Atualizar preços</button>
                <button className='sec' disabled={ocupado} onClick={() => onNavegar('/nova')}>Novo lançamento</button>
              </div>
            </div>
          );
        }

        if (b.tipo === 'cotacoes') {
          return (
            <div key={i} className='chat-bloco'>
              <div className='chat-bloco-topo'><strong>Cotações</strong></div>
              <div className='cards chat-bloco-cards'>
                {b.itens.map((it) => (
                  <div key={it.simbolo} className='card chat-bloco-cotacao'>
                    <div className='rotulo'>{it.simbolo}</div>
                    <div className='valor'>{brl(it.preco)}</div>
                    <button className='sec' disabled={ocupado} onClick={() => onNavegar(`/cotacao/${encodeURIComponent(it.simbolo)}`)}>Registrar cotação</button>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        return (
          <div key={i} className='chat-bloco'>
            <div className='chat-bloco-topo'>
              <strong>{b.operacao === 'compra' ? 'Compra registrada' : 'Venda registrada'}</strong>
              <span>{b.data.split('-').reverse().join('/')}</span>
            </div>
            <div className='chat-bloco-linhas'>
              <div><span>Ativo</span><strong>{b.simbolo}</strong></div>
              <div><span>Plataforma</span><strong>{b.plataforma}</strong></div>
              <div><span>Quantidade</span><strong>{fmtQtd(b.quantidade)}</strong></div>
              <div><span>Valor</span><strong>{brl(b.valor)}</strong></div>
              <div><span>Cotação</span><strong>{brl(b.cotacao)}</strong></div>
            </div>
            <div className='chat-bloco-acoes'>
              <button className='sec' disabled={ocupado} onClick={() => onNavegar('/nova')}>Novo lançamento</button>
              <button className='sec' disabled={ocupado} onClick={() => onNavegar('/')}>Ver carteira</button>
            </div>
          </div>
        );
      })}
    </>
  );
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add components/ChatBlocos.tsx
git commit -m "feat: add chat block components"
```

---

### Task 5: Integrar os blocos no Chat

**Files:**
- Modify: `components/Chat.tsx:1-7,7,47-48,149-154,200-210`

- [ ] **Step 1: Ajustar imports**

Troque:

```tsx
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { hoje } from '@/lib/util';
```

por:

```tsx
import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { hoje } from '@/lib/util';
import ChatBlocos from '@/components/ChatBlocos';
import type { Bloco } from '@/lib/chat-blocos';
```

- [ ] **Step 2: Ampliar `Msg`**

Troque:

```ts
type Msg = { role: 'user' | 'assistant'; content: string; erro?: boolean; imagem?: string };
```

por:

```ts
type Msg = { role: 'user' | 'assistant'; content: string; erro?: boolean; imagem?: string; ui?: Bloco[] };
```

- [ ] **Step 3: Criar o router no componente**

Logo após a abertura da função `Chat`, adicione:

```tsx
  const router = useRouter();
```

- [ ] **Step 4: Guardar os blocos na mensagem**

Troque:

```tsx
      setMsgs((p) => [...p, { role: 'assistant', content: j.resposta }]);
```

por:

```tsx
      setMsgs((p) => [...p, { role: 'assistant', content: j.resposta, ui: j.ui }]);
```

- [ ] **Step 5: Renderizar os blocos após a bolha**

Troque:

```tsx
        {msgs.map((m, i) => (
          <div key={i} className={`bolha ${m.role === 'user' ? 'eu' : 'ia'} ${m.erro ? 'erro' : ''}`}>
            {m.imagem && <img src={m.imagem} alt='Comprovante enviado' />}
            {m.content}
          </div>
        ))}
```

por:

```tsx
        {msgs.map((m, i) => (
          <Fragment key={i}>
            <div className={`bolha ${m.role === 'user' ? 'eu' : 'ia'} ${m.erro ? 'erro' : ''}`}>
              {m.imagem && <img src={m.imagem} alt='Comprovante enviado' />}
              {m.content}
            </div>
            {m.ui?.length ? (
              <ChatBlocos
                blocos={m.ui}
                onAcao={enviar}
                onNavegar={(destino) => router.push(destino)}
                ocupado={enviando}
              />
            ) : null}
          </Fragment>
        ))}
```

- [ ] **Step 6: Verificar tipos e build**

Run: `npx tsc --noEmit && npm run build`
Expected: compila sem erros.

- [ ] **Step 7: Commit**

```bash
git add components/Chat.tsx
git commit -m "feat: render UI blocks in chat"
```

---

### Task 6: Estilos dos blocos

**Files:**
- Modify: `app/globals.css` (depois das regras de `.chat.pagina`)

- [ ] **Step 1: Adicionar as regras**

```css
.chat-bloco { align-self:stretch; background:var(--surface-2); border:1px solid var(--borda); border-radius:12px; padding:12px; font-size:13px; }
.chat-bloco-topo { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; }
.chat-bloco-topo span { color:var(--suave); font-size:12px; }
.chat-bloco .tabela { max-height:220px; overflow-y:auto; background:var(--surface); border-radius:8px; }
.chat-bloco table { width:100%; border-collapse:collapse; font-size:12px; }
.chat-bloco th, .chat-bloco td { padding:6px 8px; text-align:right; white-space:nowrap; }
.chat-bloco th:first-child, .chat-bloco td:first-child { text-align:left; }
.chat-bloco-acoes { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
.chat-bloco-acoes button { height:34px; padding:0 12px; font-size:12px; }
.chat-bloco-cards { grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); gap:8px; }
.chat-bloco-cards .card { padding:10px; }
.chat-bloco-cards .card .valor { font-size:16px; margin:4px 0 8px; }
.chat-bloco-linhas { display:grid; gap:4px; }
.chat-bloco-linhas > div { display:flex; justify-content:space-between; gap:12px; }
.chat-bloco-linhas span { color:var(--suave); }
@media (max-width:520px) {
  .chat-bloco-cards { grid-template-columns:1fr; }
}
```

- [ ] **Step 2: Rodar o build**

Run: `npm run build`
Expected: sem erros; as rotas continuam as mesmas.

- [ ] **Step 3: Commit**

```bash
git add app/globals.css
git commit -m "style: chat UI blocks"
```

---

### Task 7: Verificação manual e deploy

**Files:**
- Nenhum.

- [ ] **Step 1: Rodar localmente**

Run: `npm run dev`

- [ ] **Step 2: Roteiro manual (logado)**

No painel lateral e em `/assistente`:

1. "Como está minha carteira?" → aparece o card Carteira com tabela e ações.
2. Clicar "Atualizar preços" → a mensagem é enviada e os preços/valores mudam.
3. "Preço do BTC" → card Cotações com "Registrar cotação".
4. "Comprei 0,01 BTC por R$ 3.000 na Binance hoje" → card "Compra registrada" com os valores.
5. Pergunta fora do escopo → somente texto, sem card.

Expected: todas as etapas sem erro no console e sem HTML cru na tela.

- [ ] **Step 3: Push**

```bash
git push origin main
```

Expected: deploy automático; conferir status `READY`.

- [ ] **Step 4: Confirmar produção**

Abrir `/assistente` em produção e repetir a etapa 1.

---

## Notas de execução

- `ui` nunca é enviado de volta ao modelo: o histórico continua usando apenas
  `{ role, content }`.
- Não alterar `components/Painel.tsx`.
- Não introduzir `dangerouslySetInnerHTML` em nenhum ponto.
