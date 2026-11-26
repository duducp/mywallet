# Página do Assistente Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar a rota `/assistente` em tela cheia, reutilizando o componente `Chat` já existente no painel lateral.

**Architecture:** `Chat` ganha a prop opcional `pagina`; a mesma árvore de markup é usada nos dois contextos, mudando apenas a classe CSS e o ícone do botão do topo. Uma página client com `useSessao` monta o componente em modo página.

**Tech Stack:** Next.js 15 App Router, TypeScript, CSS global. Sem framework de testes — verificação por `tsc`, `next build` e checagem da rota.

**Spec:** `docs/superpowers/specs/2026-11-26-assistente-page-design.md`

---

## File Structure

- Modify: `components/Chat.tsx` — props opcionais, modo página, ícone de voltar.
- Create: `app/assistente/page.tsx` — rota dedicada com guarda de sessão.
- Modify: `app/globals.css` — estilos `.chat.pagina` e largura máxima do conteúdo.

---

### Task 1: Modo página no componente Chat

**Files:**
- Modify: `components/Chat.tsx:2,47,131,137`

- [ ] **Step 1: Ampliar os imports de ícones**

Troque:

```ts
import { ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
```

por:

```ts
import { ArrowLeft, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
```

- [ ] **Step 2: Trocar a assinatura do componente**

Troque:

```ts
export default function Chat({ aberto, onFechar, onMudou }: { aberto: boolean; onFechar: () => void; onMudou: () => void }) {
```

por:

```ts
type ChatProps = {
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
};

export default function Chat({ aberto = true, onFechar = () => {}, onMudou = () => {}, pagina = false }: ChatProps) {
```

- [ ] **Step 3: Ajustar a classe do container**

Troque:

```tsx
    <div className={`chat ${aberto ? '' : 'oculto'}`}>
```

por:

```tsx
    <div className={`chat${pagina ? ' pagina' : ''}${!pagina && !aberto ? ' oculto' : ''}`}>
```

- [ ] **Step 4: Trocar o botão de fechar por voltar no modo página**

Troque:

```tsx
        <button className='sec fechar' onClick={onFechar} aria-label='Fechar'><X size={16} /></button>
```

por:

```tsx
        <button className='sec fechar' onClick={onFechar} aria-label={pagina ? 'Voltar' : 'Fechar'}>
          {pagina ? <ArrowLeft size={16} /> : <X size={16} />}
        </button>
```

- [ ] **Step 5: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros (`Painel` continua compilando com as props obrigatórias antigas, que agora são opcionais).

- [ ] **Step 6: Commit**

```bash
git add components/Chat.tsx
git commit -m "feat: add full-screen mode to Chat component"
```

---

### Task 2: Rota /assistente

**Files:**
- Create: `app/assistente/page.tsx`

- [ ] **Step 1: Criar a página**

```tsx
'use client';

import { useRouter } from 'next/navigation';
import Chat from '@/components/Chat';
import { useSessao } from '@/lib/useSessao';

export default function Assistente() {
  const router = useRouter();
  const pronto = useSessao();

  if (!pronto) return null;
  return <Chat pagina onFechar={() => router.push('/')} />;
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add app/assistente/page.tsx
git commit -m "feat: add assistant page route"
```

---

### Task 3: Estilos de tela cheia

**Files:**
- Modify: `app/globals.css:191-194` (logo após o bloco `.chat` e `.chat.oculto`)

- [ ] **Step 1: Adicionar as regras**

Depois de `.chat.oculto { display:none; }`, adicione:

```css
.chat.pagina { position:fixed; inset:0; width:auto; height:auto; border:0; border-radius:0; box-shadow:none; }
.chat.pagina .chat-topo,
.chat.pagina .chat-msgs,
.chat.pagina .anexo,
.chat.pagina .chat-entrada { width:100%; max-width:900px; margin-left:auto; margin-right:auto; }
```

- [ ] **Step 2: Rodar o build**

Run: `npm run build`
Expected: compila; lista de rotas inclui `○ /assistente`.

- [ ] **Step 3: Commit**

```bash
git add app/globals.css
git commit -m "style: full-screen layout for assistant page"
```

---

### Task 4: Verificação e deploy

**Files:**
- Nenhum arquivo novo.

- [ ] **Step 1: Confirmar que o painel não mudou de comportamento**

Run: `git diff HEAD~3 -- components/Painel.tsx`
Expected: diff vazio (o FAB e o `Chat` do painel continuam iguais).

- [ ] **Step 2: Testar a rota localmente**

Run: `npm run dev` e, em outro terminal:

```bash
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/assistente"
```

Expected: `200`. No navegador, a página deve abrir em tela cheia, com o botão
voltar (`ArrowLeft`) no topo, e o FAB do painel deve continuar abrindo o painel
lateral.

- [ ] **Step 3: Push**

```bash
git push origin main
```

Expected: deploy automático na Vercel.

- [ ] **Step 4: Confirmar produção**

Run (depois do deploy ficar `READY`):

```bash
curl -s -o /dev/null -w "%{http_code}\n" "https://mywallet-duducp.vercel.app/assistente"
```

Expected: `200` (a proteção SSO pode exigir sessão no navegador; a rota existe e
renderiza o shell).

---

## Notas de execução

- Não alterar `components/Painel.tsx`.
- Não adicionar link/atalho novo para `/assistente` nesta entrega (fora de
  escopo do spec).
- O `onMudou` da página fica como no-op; ao voltar para `/`, o painel recarrega
  ao montar.
