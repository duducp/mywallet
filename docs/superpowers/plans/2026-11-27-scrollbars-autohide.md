# Barras de rolagem ocultas até a rolagem — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar todas as barras de rolagem invisíveis em repouso e visíveis apenas enquanto a área correspondente está sendo rolada.

**Architecture:** Um componente cliente sem UI (`RolagemAutoOculta`) escuta `scroll` em fase de captura no `document`, marca o elemento rolado com `data-rolagem="ativa"` e remove a marca após 900 ms sem rolagem. Enquanto o observer está montado, ele marca `<html>` com `data-rolagem-auto="ativa"`; o CSS em `app/globals.css` só esconde as barras sob esse atributo (sem JS, o navegador mantém as barras nativas) e pinta o polegar com o token `--color-text-tertiary` apenas sob `data-rolagem="ativa"`. `.ticker-scroll` fica de fora.

**Tech Stack:** Next.js 15, React 19, TypeScript, CSS puro sobre tokens do BoardUI.

**Testes:** o projeto não tem suíte automatizada. A verificação é `npx tsc --noEmit`, `npm run build` e o checklist manual da tarefa 3.

**Spec:** `docs/superpowers/specs/2026-11-27-scrollbars-autohide-design.md`

---

### Task 1: Componente que revela a barra durante a rolagem

**Files:**
- Create: `components/ui/rolagem.tsx`

- [ ] **Step 1: Criar o componente**

```tsx
// components/ui/rolagem.tsx
'use client';

import { useEffect } from 'react';

const ESPERA_MS = 900;

/**
 * Mantém as barras de rolagem escondidas até que a área seja rolada.
 * O CSS reage ao atributo `data-rolagem="ativa"` no elemento rolado.
 */
export function RolagemAutoOculta() {
  useEffect(() => {
    const timers = new WeakMap<HTMLElement, number>();

    function limparDepois(elemento: HTMLElement) {
      const anterior = timers.get(elemento);
      if (anterior) window.clearTimeout(anterior);
      timers.set(
        elemento,
        window.setTimeout(() => {
          delete elemento.dataset.rolagem;
          timers.delete(elemento);
        }, ESPERA_MS),
      );
    }

    function aoRolar(evento: Event) {
      const alvo =
        evento.target instanceof Document
          ? document.documentElement
          : evento.target instanceof HTMLElement
            ? evento.target
            : null;
      if (!alvo) return;
      alvo.dataset.rolagem = 'ativa';
      limparDepois(alvo);
    }

    document.addEventListener('scroll', aoRolar, { passive: true, capture: true });
    return () => document.removeEventListener('scroll', aoRolar, { capture: true });
  }, []);

  return null;
}
```

> No código final, o efeito também mantém os timers em um `Set` para limpar tudo
> no unmount, ignora `.ticker-scroll` e marca `<html>` com
> `data-rolagem-auto="ativa"` logo após registrar o listener (o CSS depende
> desse atributo; ver Task 2).

- [ ] **Step 2: Rodar o typecheck**

Run: `npx tsc --noEmit`
Expected: sem saída de erro (exit 0).

- [ ] **Step 3: Commit**

```bash
git add components/ui/rolagem.tsx
git commit -m "feat: reveal scrollbars while scrolling"
```

---

### Task 2: CSS das barras

**Files:**
- Modify: `app/globals.css` (inserir depois do bloco `.ticker-scroll::-webkit-scrollbar`)

- [ ] **Step 1: Adicionar as regras**

Inserir logo após o bloco que termina em:

```css
.ticker-scroll::-webkit-scrollbar {
  display: none;
}
```

o seguinte conteúdo:

```css
/* Barras de rolagem só aparecem enquanto a área está sendo rolada.
 * O componente RolagemAutoOculta marca o elemento com data-rolagem="ativa".
 * A cor vem do token de texto terciário (neutro claro no tema claro e escuro
 * no tema escuro).
 * O seletor html[data-rolagem-auto] é o fallback: sem JS, as barras nativas
 * continuam visíveis. */
@layer base {
  html[data-rolagem-auto] {
    scrollbar-gutter: stable;
  }

  html[data-rolagem-auto] *:not(.ticker-scroll) {
    scrollbar-width: thin;
    scrollbar-color: transparent transparent;
  }

  html[data-rolagem-auto] *:not(.ticker-scroll)[data-rolagem='ativa'] {
    scrollbar-color: var(--color-text-tertiary) transparent;
  }

  html[data-rolagem-auto] *:not(.ticker-scroll)::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  html[data-rolagem-auto] *:not(.ticker-scroll)::-webkit-scrollbar-track {
    background: transparent;
  }

  html[data-rolagem-auto] *:not(.ticker-scroll)::-webkit-scrollbar-thumb {
    background-color: transparent;
    border-radius: 9999px;
  }

  html[data-rolagem-auto] *:not(.ticker-scroll)[data-rolagem='ativa']::-webkit-scrollbar-thumb {
    background-color: var(--color-text-tertiary);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/globals.css
git commit -m "style: hide scrollbars until the area scrolls"
```

---

### Task 3: Montar no layout e verificar

**Files:**
- Modify: `app/layout.tsx:11` (imports) e `app/layout.tsx:55-56` (corpo)

- [ ] **Step 1: Importar o componente**

Depois de:

```tsx
import { PwaRegister } from '@/components/pwa-register';
```

adicionar:

```tsx
import { RolagemAutoOculta } from '@/components/ui/rolagem';
```

- [ ] **Step 2: Montar dentro do `body`**

Trocar:

```tsx
          <PwaRegister />
          <TemaProvider />
```

por:

```tsx
          <PwaRegister />
          <RolagemAutoOculta />
          <TemaProvider />
```

> Ao montar, o efeito do componente liga `data-rolagem-auto="ativa"` no `<html>`
> (e o remove no unmount), que é o que habilita as regras de barra de rolagem
> da Task 2.

- [ ] **Step 3: Rodar o typecheck**

Run: `npx tsc --noEmit`
Expected: sem saída de erro (exit 0).

- [ ] **Step 4: Rodar o build**

Run: `npm run build`
Expected: build concluído, com a lista de rotas completa (nenhuma rota some) e sem warnings novos.

- [ ] **Step 5: Conferir manualmente no `npm run dev`**

Com o app aberto no desktop:

1. Carteira com conteúdo suficiente para rolar: a barra da página não aparece
   parada; ao girar a roda, ela surge e some ~1 s depois de parar.
2. Abrir o dialog de filtros (ou de preços) que tenha lista com rolagem
   interna: a barra aparece só dentro dele enquanto ele rola, sem acender a
   barra da página.
3. Assistente com histórico longo: o thread rola e a barra aparece; a página
   atrás continua sem barra.
4. `TickerPrecos` continua sem barra nenhuma, mesmo ao arrastar.
5. Alternar para o tema escuro: a barra aparece em tom claro sobre o fundo
   escuro, sem sumir.
6. Login e `/redefinir-senha` (fora do shell) também revelam a barra ao rolar.
7. Rolar pelo teclado (PageDown/End): a barra aparece igual.
8. Em viewport mobile (DevTools), nada muda de comportamento ou de layout.

- [ ] **Step 6: Commit**

```bash
git add app/layout.tsx
git commit -m "feat: mount auto-hiding scrollbar observer"
```
