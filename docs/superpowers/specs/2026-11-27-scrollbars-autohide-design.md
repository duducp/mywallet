# Barras de rolagem ocultas até a rolagem — design

Data: 2026-11-27
Status: aprovado (design)

## Objetivo

Deixar a interface mais limpa no desktop: as barras de rolagem ficam
invisíveis em repouso e só aparecem enquanto a área correspondente está sendo
rolada, sumindo de novo depois de um instante parado. Nada muda na forma de
rolar (roda, trackpad, toque ou teclado) e nenhuma barra é removida do
funcionamento.

Vale para toda área rolável: o documento, dialogs (bottom sheets), o thread do
assistente, listas com rolagem interna e a tela de login.

## Decisões

- **Escopo**: toda área rolável, sem editar componente por componente.
- **Gatilho**: somente rolagem. Hover sobre a área não revela a barra.
- **Tempo de permanência**: ~900 ms depois do último evento de rolagem.
- **Sem animação de entrada/saída**: a barra aparece e some de forma imediata
  para não brigar com a pintura nativa do scrollbar.
- **Largura reservada**: `thin` (8px no WebKit), sempre reservada, para o
  conteúdo não deslocar quando o polegar aparece.
- **Cor**: token semântico, com variante clara/escura via `.dark`; nada de
  hex ou paleta crua.
- **Ticker de cotações** continua com a barra permanentemente oculta, como
  hoje: as regras novas excluem `.ticker-scroll`.
- **Acessibilidade**: a barra continua existindo e operável; só o contraste do
  polegar muda. Nenhum `overflow: hidden`, nenhum interceptador de
  `wheel`/`touchmove`.

## Arquitetura

### `components/ui/rolagem.tsx`

Componente cliente minúsculo, sem UI, montado uma vez:

```tsx
'use client'

export function RolagemAutoOculta() {
  useEffect(() => {
    const timers = new WeakMap<EventTarget, number>()
    const limpar = (alvo: EventTarget) => {
      const alvoEl = alvo instanceof Document ? document.documentElement : (alvo as HTMLElement)
      if (!alvoEl?.dataset) return
      delete alvoEl.dataset.rolagem
    }
    const aoRolar = (event: Event) => {
      const alvo = event.target === document ? document.documentElement : (event.target as HTMLElement)
      if (!alvo || alvo.nodeType !== 1) return
      alvo.dataset.rolagem = 'ativa'
      const anterior = timers.get(alvo)
      if (anterior) window.clearTimeout(anterior)
      timers.set(alvo, window.setTimeout(() => limpar(alvo), 900))
    }
    document.addEventListener('scroll', aoRolar, { passive: true, capture: true })
    return () => document.removeEventListener('scroll', aoRolar, { capture: true })
  }, [])
  return null
}
```

- `scroll` não borbulha, por isso o listener usa `capture: true`; assim pega o
  documento e qualquer container interno com um único listener.
- O `WeakMap` garante um timer por elemento sem vazar referências.
- O atributo fica no próprio elemento rolável (`data-rolagem="ativa"`), não no
  `<html>`, para não acender barras de áreas que não estão rolando.

### `app/layout.tsx`

Monta `<RolagemAutoOculta />` dentro do `<body>`, ao lado dos providers já
existentes. Fica fora do `AppShell` de propósito, para cobrir também
`/redefinir-senha` e o login.

### `app/globals.css`

Regras novas, depois das regras do ticker para não sobrescrevê-lo:

```css
:root { --cor-scrollbar: var(--color-neutral-400); }
.dark { --cor-scrollbar: var(--color-neutral-600); }

*:not(.ticker-scroll) {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}

*:not(.ticker-scroll)[data-rolagem='ativa'] {
  scrollbar-color: var(--cor-scrollbar) transparent;
}

*:not(.ticker-scroll)::-webkit-scrollbar { width: 8px; height: 8px; }
*:not(.ticker-scroll)::-webkit-scrollbar-track { background: transparent; }
*:not(.ticker-scroll)::-webkit-scrollbar-thumb {
  background-color: transparent;
  border-radius: 9999px;
}
*:not(.ticker-scroll)[data-rolagem='ativa']::-webkit-scrollbar-thumb {
  background-color: var(--cor-scrollbar);
}
```

O polegar transparente em repouso mantém a geometria (sem salto de layout). No
Firefox, `scrollbar-color` faz o mesmo papel. Safari e Chrome usam os
pseudo-elementos. Em iOS/Android as barras já são overlay e o resultado é o
mesmo de hoje.

## Casos e limites

- Rolagem por teclado (setas, PageDown, Tab para fora da viewport) dispara
  `scroll`, então a barra aparece igual.
- Rolagem programática (`scrollTo`, `scrollIntoView`) também dispara.
- `prefers-reduced-motion`: nada a fazer, não há animação.
- O componente não pode quebrar a hidratação: é `null` e só age em efeito.
- Se o navegador não suportar `data-*` no alvo (ex.: `Document` em algum
  evento), o handler ignora e nada quebra.

## Fora de escopo

- Barra customizada em React (arrastável, com indicador próprio).
- Esconder/mostrar por hover.
- Mudar o comportamento do `ScrollFade`/gradiente de topo de áreas internas.
