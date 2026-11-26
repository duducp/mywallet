# Melhorias do Assistente Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Respostas curtas quando há card, atualizações de preço em cards, card de carteira mais completo e UX básica do chat (hora, copiar, ir para o fim).

**Architecture:** O servidor passa a resumir o texto quando gera blocos e a devolver `cotacoes` também nas ferramentas de atualização. No cliente, `ChatBlocos` enriquece o card e `Chat` adiciona metadados e controle de scroll. Sem streaming nem persistência.

**Tech Stack:** Next.js 15 App Router, TypeScript, CSS global, Supabase.

**Spec:** `docs/superpowers/specs/2026-11-26-assistant-ux-improvements-design.md`

---

## File Structure

- Modify: `lib/chat-blocos.ts` — `precoMedio` e `cotacao` em `PosicaoBloco`.
- Modify: `app/api/chat/route.ts` — prompt, `resumoCurto`, blocos de atualização, mapeamento.
- Modify: `components/ChatBlocos.tsx` — card com `%` e 4 métricas.
- Modify: `components/Chat.tsx` — hora, copiar, scroll.
- Modify: `app/globals.css` — estilos novos.

---

### Task 1: Campos extras na posição

**Files:**
- Modify: `lib/chat-blocos.ts`
- Modify: `app/api/chat/route.ts:180-190` (mapeamento dentro de `consultar_carteira`)

- [ ] **Step 1: Ampliar `PosicaoBloco`**

Em `lib/chat-blocos.ts`, troque:

```ts
export type PosicaoBloco = {
  simbolo: string;
  plataforma: string;
  saldo: number;
  valorAtual: number | null;
  lucro: number | null;
  lucroPct: number | null;
};
```

por:

```ts
export type PosicaoBloco = {
  simbolo: string;
  plataforma: string;
  saldo: number;
  valorAtual: number | null;
  lucro: number | null;
  lucroPct: number | null;
  precoMedio: number;
  cotacao: number | null;
};
```

- [ ] **Step 2: Preencher os campos no servidor**

No bloco `carteira` de `consultar_carteira`, troque o `map`:

```ts
          posicoes: abertas.map((p) => ({
            simbolo: p.simbolo,
            plataforma: p.plataforma,
            saldo: p.saldo,
            valorAtual: p.valor_atual,
            lucro: p.lucro,
            lucroPct: p.lucro_pct,
          })),
```

por:

```ts
          posicoes: abertas.map((p) => ({
            simbolo: p.simbolo,
            plataforma: p.plataforma,
            saldo: p.saldo,
            valorAtual: p.valor_atual,
            lucro: p.lucro,
            lucroPct: p.lucro_pct,
            precoMedio: p.preco_medio,
            cotacao: p.cotacao_atual,
          })),
```

- [ ] **Step 3: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 4: Commit**

```bash
git add lib/chat-blocos.ts app/api/chat/route.ts
git commit -m "feat: add price fields to wallet block"
```

---

### Task 2: Resposta curta e cards de atualização

**Files:**
- Modify: `app/api/chat/route.ts:155-157,297,365-375,405-440`

- [ ] **Step 1: Regra no system prompt**

Troque o final de `sistema()`:

```ts
ESTILO
Responda em português do Brasil, curto, sem markdown pesado (sem tabelas nem títulos).`;
```

por:

```ts
ESTILO
Responda em português do Brasil, curto, sem markdown pesado (sem tabelas nem títulos).
Quando uma ferramenta gerar um card visual (carteira, cotações ou lançamento), use no máximo 2 frases, não repita números que já aparecem no card e não termine com uma pergunta cuja resposta seja um botão do card.`;
```

- [ ] **Step 2: Criar `resumoCurto`**

Logo após o fechamento de `sistema()`, adicione:

```ts
// Com card na tela, evita paredão de texto: mantém no máximo as 2 primeiras frases.
function resumoCurto(texto: string): string {
  const t = texto.trim();
  if (t.length <= 280) return t;
  const frases = t.match(/[^.!?]+[.!?]+/g) ?? [];
  let saida = '';
  for (const f of frases.slice(0, 2)) {
    if ((saida + f).trim().length > 320) break;
    saida += f;
  }
  const curto = saida.trim() || t.slice(0, 280).trim();
  return curto === t ? curto : `${curto}…`;
}
```

- [ ] **Step 3: Card em `atualizar_cotacao`**

Troque:

```ts
      return { texto: `Cotacao de ${simbolo} atualizada para R$ ${r2(cot)} em ${data}.`, mudou: true };
```

por:

```ts
      return {
        texto: `Cotacao de ${simbolo} atualizada para R$ ${r2(cot)} em ${data}.`,
        mudou: true,
        ui: [{ tipo: 'cotacoes', itens: [{ simbolo, preco: cot }] }],
      };
```

- [ ] **Step 4: Card em `atualizar_precos`**

Troque:

```ts
      return { texto: 'Precos atualizados: ' + linhas.map((l) => `${l.simbolo} R$ ${l.cotacao}`).join(', '), mudou: true };
```

por:

```ts
      return {
        texto: 'Precos atualizados: ' + linhas.map((l) => `${l.simbolo} R$ ${l.cotacao}`).join(', '),
        mudou: true,
        ui: [{
          tipo: 'cotacoes',
          itens: linhas.map((l) => ({ simbolo: l.simbolo, preco: l.cotacao })),
        }],
      };
```

- [ ] **Step 5: Aplicar o resumo na resposta final**

Troque:

```ts
      return Response.json({ resposta: String(m.content ?? '').trim() || 'Pronto.', mudou, ...(blocos.length ? { ui: blocos } : {}) });
```

por:

```ts
      const texto = String(m.content ?? '').trim() || 'Pronto.';
      return Response.json({ resposta: blocos.length ? resumoCurto(texto) : texto, mudou, ...(blocos.length ? { ui: blocos } : {}) });
```

- [ ] **Step 6: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 7: Commit**

```bash
git add app/api/chat/route.ts
git commit -m "feat: shorten assistant text when UI blocks exist"
```

---

### Task 3: Card de carteira mais completo

**Files:**
- Modify: `components/ChatBlocos.tsx`

- [ ] **Step 1: Mostrar lucro com porcentagem**

Troque:

```tsx
                      <div className={`chat-bloco-posicao-valor ${p.lucro == null ? '' : p.lucro >= 0 ? 'lucro' : 'prejuizo'}`}>{brl(p.lucro)}</div>
                      <div className='chat-bloco-posicao-linhas'>
                        <div><span>Saldo</span><strong>{fmtQtd(p.saldo)}</strong></div>
                        <div><span>Valor</span><strong>{brl(p.valorAtual)}</strong></div>
                      </div>
```

por:

```tsx
                      <div className={`chat-bloco-posicao-valor ${p.lucro == null ? '' : p.lucro >= 0 ? 'lucro' : 'prejuizo'}`}>
                        {brl(p.lucro)}
                        {p.lucroPct != null ? <small> ({p.lucroPct.toFixed(2)}%)</small> : null}
                      </div>
                      <div className='chat-bloco-posicao-linhas'>
                        <div><span>Saldo</span><strong>{fmtQtd(p.saldo)}</strong></div>
                        <div><span>Valor</span><strong>{brl(p.valorAtual)}</strong></div>
                        <div><span>Preço médio</span><strong>{brl(p.precoMedio)}</strong></div>
                        <div><span>Cotação</span><strong>{brl(p.cotacao)}</strong></div>
                      </div>
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add components/ChatBlocos.tsx
git commit -m "feat: show more wallet data in chat card"
```

---

### Task 4: Hora e copiar no chat

**Files:**
- Modify: `components/Chat.tsx:1-10,12,48-50,80-100,150-170`

- [ ] **Step 1: Imports e helper**

Troque:

```tsx
import { ArrowLeft, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
```

por:

```tsx
import { ArrowLeft, Check, Copy, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
```

Logo após o tipo `Msg`, adicione:

```ts
const horaCurta = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
```

- [ ] **Step 2: `hora` na mensagem**

Troque:

```ts
type Msg = { role: 'user' | 'assistant'; content: string; erro?: boolean; imagem?: string; ui?: Bloco[] };
```

por:

```ts
type Msg = { role: 'user' | 'assistant'; content: string; erro?: boolean; imagem?: string; ui?: Bloco[]; hora?: number };
```

- [ ] **Step 3: Estado de cópia**

Depois do `const router = useRouter();`, adicione:

```tsx
  const [copiado, setCopiado] = useState<number | null>(null);
```

- [ ] **Step 4: Marcar hora ao criar mensagens**

Troque:

```ts
    const nova: Msg = { role: 'user', content: digitado || 'Segue o comprovante.', imagem: anexo ?? undefined };
```

por:

```ts
    const nova: Msg = { role: 'user', content: digitado || 'Segue o comprovante.', imagem: anexo ?? undefined, hora: Date.now() };
```

Troque:

```ts
      setMsgs((p) => [...p, { role: 'assistant', content: j.resposta, ui: j.ui }]);
```

por:

```ts
      setMsgs((p) => [...p, { role: 'assistant', content: j.resposta, ui: j.ui, hora: Date.now() }]);
```

- [ ] **Step 5: Função de copiar**

Dentro do componente, antes do `return`, adicione:

```tsx
  async function copiar(texto: string, i: number) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(i);
      setTimeout(() => setCopiado((atual) => (atual === i ? null : atual)), 2000);
    } catch {
      // clipboard indisponível; não quebra a mensagem
    }
  }
```

- [ ] **Step 6: Renderizar meta da mensagem**

No `msgs.map`, depois da `div.bolha`, adicione:

```tsx
            <div className={`msg-meta${m.role === 'user' ? ' direita' : ''}`}>
              {m.hora ? <time>{horaCurta(m.hora)}</time> : null}
              {m.role === 'assistant' && !m.erro ? (
                <button className='copiar' onClick={() => copiar(m.content, i)} aria-label='Copiar resposta'>
                  {copiado === i ? <Check size={13} /> : <Copy size={13} />}
                  {copiado === i ? 'Copiado' : 'Copiar'}
                </button>
              ) : null}
            </div>
```

- [ ] **Step 7: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 8: Commit**

```bash
git add components/Chat.tsx
git commit -m "feat: add timestamps and copy to chat messages"
```

---

### Task 5: Rolagem inteligente

**Files:**
- Modify: `components/Chat.tsx:2,15,48-60,150-210`

- [ ] **Step 1: Importar `ArrowDown`**

Troque:

```tsx
import { ArrowLeft, Check, Copy, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
```

por:

```tsx
import { ArrowDown, ArrowLeft, Check, Copy, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
```

- [ ] **Step 2: Estado e ref do container**

Junto ao `const fim = useRef<HTMLDivElement>(null);`, adicione:

```tsx
  const msgsRef = useRef<HTMLDivElement>(null);
  const [noFim, setNoFim] = useState(true);
```

- [ ] **Step 3: Auto-scroll só quando estiver no fim**

Troque:

```tsx
  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, enviando, aberto]);
```

por:

```tsx
  useEffect(() => {
    if (noFim) fim.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, enviando, aberto]); // noFim de propósito fora: evita puxar a tela ao voltar
```

- [ ] **Step 4: Detectar scroll**

Troque:

```tsx
      <div className='chat-msgs'>
```

por:

```tsx
      <div
        className='chat-msgs'
        ref={msgsRef}
        onScroll={() => {
          const el = msgsRef.current;
          if (el) setNoFim(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
        }}
      >
```

- [ ] **Step 5: Botão de ir para o fim**

Antes de `<div className='chat-entrada'>`, adicione:

```tsx
      {!noFim && (
        <button
          className='ir-fim'
          onClick={() => fim.current?.scrollIntoView({ behavior: 'smooth' })}
          aria-label='Ir para o fim'
        >
          <ArrowDown size={16} />
        </button>
      )}
```

- [ ] **Step 6: Build**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros.

- [ ] **Step 7: Commit**

```bash
git add components/Chat.tsx
git commit -m "feat: add smart scroll to chat"
```

---

### Task 6: Estilos

**Files:**
- Modify: `app/globals.css`

- [ ] **Step 1: Ajustar grid e métricas do card**

Troque:

```css
.chat-bloco-cards { grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); gap:8px; }
```

por:

```css
.chat-bloco-cards { grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:8px; }
```

Troque:

```css
.chat-bloco-posicao-linhas { display:grid; gap:2px; font-size:12px; }
.chat-bloco-posicao-linhas > div { display:flex; justify-content:space-between; gap:8px; }
```

por:

```css
.chat-bloco-posicao-valor small { font-size:11px; font-weight:500; }
.chat-bloco-posicao-linhas { display:grid; grid-template-columns:1fr 1fr; gap:6px 10px; font-size:12px; }
.chat-bloco-posicao-linhas > div { display:flex; flex-direction:column; gap:1px; min-width:0; }
.chat-bloco-posicao-linhas strong { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
```

- [ ] **Step 2: Meta, copiar e ir para o fim**

No fim do bloco do chat (depois de `.versao` ou das regras `.chat-bloco`), adicione:

```css
.msg-meta { display:flex; align-items:center; gap:8px; font-size:11px; color:var(--suave); margin:-2px 0 2px; }
.msg-meta.direita { justify-content:flex-end; }
.msg-meta .copiar { height:22px; padding:0 4px; font-size:11px; background:none; border:0; color:var(--suave);
  display:inline-flex; align-items:center; gap:4px; }
.msg-meta .copiar:hover { color:var(--texto); opacity:1; }
.ir-fim { position:absolute; right:12px; bottom:74px; z-index:2; width:36px; height:36px; padding:0; border-radius:99px;
  display:grid; place-items:center; background:var(--surface); border:1px solid var(--borda); box-shadow:0 6px 18px rgba(0,0,0,.25); }
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: sem erros.

- [ ] **Step 4: Commit**

```bash
git add app/globals.css
git commit -m "style: chat meta and scroll button"
```

---

### Task 7: Verificação e deploy

**Files:**
- Nenhum.

- [ ] **Step 1: Rodar localmente**

Run: `npm run dev`

- [ ] **Step 2: Roteiro manual**

No painel lateral e em `/assistente`:

1. "Como está minha carteira?" → texto de 1–2 frases + card com lucro `%`, preço médio e cotação.
2. "Qual a capital da França?" → texto curto, sem card.
3. "Atualize os preços" → card de cotações com os valores.
4. "Preço do BTC" → card de cotação + "Registrar cotação".
5. Copiar uma resposta → botão vira "Copiado" por ~2 s.
6. Rolar para cima e enviar mensagem → não é puxado para o fim; o botão "ir para o fim" aparece e funciona.

- [ ] **Step 3: Push**

```bash
git push origin main
```

Expected: deploy automático; conferir `READY`.

- [ ] **Step 4: Confirmar produção**

Repetir o item 1 em `/assistente` na produção.

---

## Notas de execução

- Não usar `dangerouslySetInnerHTML`.
- `ui` continua fora do histórico enviado à IA.
- Não alterar `components/Painel.tsx`.
- O `setTimeout` do copiar não precisa de cleanup (componente vive na sessão).
