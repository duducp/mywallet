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
- O atributo fica no próprio elemento rolável (`data-rolagem="ativa"`), não em
  todos os ancestrais, para não acender barras de áreas que não estão rolando.
  Como o app rola no documento, a rolagem do viewport escreve
  `data-rolagem="ativa"` no próprio `<html>`, e é ele que pinta a barra da
  página. Na montagem o observer também marca `<html>` com
  `data-rolagem-auto="ativa"` (removido no unmount); esse atributo é o que
  habilita as regras de barra do CSS — sem JS, o navegador mantém as barras
  nativas.

### `app/layout.tsx`

Monta `<RolagemAutoOculta />` dentro do `<body>`, ao lado dos providers já
existentes. Fica fora do `AppShell` de propósito, para cobrir também
`/redefinir-senha` e o login.

### `app/globals.css`

Regras novas, depois das regras do ticker para não sobrescrevê-lo:

```css
@layer base {
  html[data-rolagem-auto] {
    scrollbar-gutter: stable;
  }

  html[data-rolagem-auto],
  html[data-rolagem-auto] *:not(.ticker-scroll) {
    scrollbar-width: thin;
    scrollbar-color: transparent transparent;
  }

  html[data-rolagem-auto][data-rolagem='ativa'],
  html[data-rolagem-auto] *:not(.ticker-scroll)[data-rolagem='ativa'] {
    scrollbar-color: var(--color-text-tertiary) transparent;
  }

  html[data-rolagem-auto]::-webkit-scrollbar,
  html[data-rolagem-auto] *:not(.ticker-scroll)::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  html[data-rolagem-auto]::-webkit-scrollbar-track,
  html[data-rolagem-auto] *:not(.ticker-scroll)::-webkit-scrollbar-track {
    background: transparent;
  }

  html[data-rolagem-auto]::-webkit-scrollbar-thumb,
  html[data-rolagem-auto] *:not(.ticker-scroll)::-webkit-scrollbar-thumb {
    background-color: transparent;
    border-radius: 9999px;
  }

  html[data-rolagem-auto][data-rolagem='ativa']::-webkit-scrollbar-thumb,
  html[data-rolagem-auto] *:not(.ticker-scroll)[data-rolagem='ativa']::-webkit-scrollbar-thumb {
    background-color: var(--color-text-tertiary);
  }
}
```

- **Cor por token semântico**: `--color-text-tertiary` já é `neutral-400` no
  claro e `neutral-600` no escuro (`styles/theme.css`). Não criar variável
  própria nem usar a paleta crua (`AGENTS.md`).
- **`@layer base`**: deixa utilitários e componentes futuros sobrescreverem. O
  `.ticker-scroll` fica fora da camada, como hoje, e continua ganhando.
- **`scrollbar-gutter: stable` só no `html`**: o vão da barra da página fica
  sempre reservado, então navegar entre telas curtas e longas não desloca o
  conteúdo. Containers internos (thread do chat, dialog, listas) aceitam o
  deslocamento de 8px quando passam a transbordar; reservar o vão deles
  criaria uma faixa vazia permanente dentro dos painéis.
- O polegar transparente em repouso mantém a geometria do scrollbar em si. No
  Firefox, `scrollbar-color` faz o mesmo papel; Safari e Chrome usam os
  pseudo-elementos. Em iOS/Android as barras já são overlay e o resultado é o
  mesmo de hoje.

## Casos e limites

- Rolagem por teclado (setas, PageDown, Tab para fora da viewport) dispara
  `scroll`, então a barra aparece igual.
- Rolagem programática (`scrollTo`, `scrollIntoView`) também dispara.
- `prefers-reduced-motion`: nada a fazer, não há animação.
- O componente não pode quebrar a hidratação: é `null` e só age em efeito.
- Alvos que não são `Document` nem `HTMLElement` (SVG inline, outro realm) são
  ignorados; o handler não lança.
- O elemento do ticker (`.ticker-scroll`) é ignorado pelo handler: ele rola
  sozinho e não deve gerar escrita no DOM a cada quadro.

## Fora de escopo

- Barra customizada em React (arrastável, com indicador próprio).
- Esconder/mostrar por hover.
- Mudar o comportamento do `ScrollFade`/gradiente de topo de áreas internas.
