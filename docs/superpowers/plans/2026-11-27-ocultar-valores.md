# Ocultar valores na tela — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar um “olho” global que troca valores monetários, quantidades e percentuais por pontos em todas as telas, com preferência lembrada no dispositivo.

**Architecture:** Um provider client-only em `lib/privacidade.tsx` expõe `useValores()` com formatadores mascarados. O botão entra no `PageHeader` e no header do `Chat`. As telas trocam `brl`/`fmtQtd`/`toFixed` de exibição pelos formatadores do hook; `Money`, `Delta` e `DeltaPill` consultam o contexto.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind v4 + tokens BoardUI, `solar-icon-set`.

**Testes:** o projeto não tem suíte automatizada. A verificação é `npx tsc --noEmit`, `npm run build`, grep de cobertura e o checklist manual da tarefa 7.

**Spec:** `docs/superpowers/specs/2026-11-27-ocultar-valores-design.md`

---

### Task 1: Provider, hook e formatadores

**Files:**
- Create: `lib/privacidade.tsx`

- [ ] **Step 1: Criar o módulo**

```tsx
// lib/privacidade.tsx
'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { brl as brlOriginal } from '@/lib/supabase';
import { fmtQtd } from '@/lib/util';

export const CHAVE_VALORES = 'mywallet:valores-ocultos';

const MASCARA_BRL = 'R$ ••••••';
const MASCARA_QTD = '••••';
const MASCARA_PCT = '••••%';

function lerOculto(): boolean {
  try {
    return localStorage.getItem(CHAVE_VALORES) === '1';
  } catch {
    return false;
  }
}

function salvarOculto(oculto: boolean) {
  try {
    localStorage.setItem(CHAVE_VALORES, oculto ? '1' : '0');
  } catch {
    // Storage bloqueado: mantém apenas nesta sessão.
  }
}

type Privacidade = {
  oculto: boolean;
  alternar: () => void;
};

const Ctx = createContext<Privacidade | null>(null);

export function PrivacidadeProvider({ children }: { children: ReactNode }) {
  const [oculto, setOculto] = useState(lerOculto);

  useEffect(() => {
    const aoMudar = (e: StorageEvent) => {
      if (e.key === CHAVE_VALORES) setOculto(lerOculto());
    };
    window.addEventListener('storage', aoMudar);
    return () => window.removeEventListener('storage', aoMudar);
  }, []);

  const alternar = useCallback(() => {
    setOculto((atual) => {
      const proximo = !atual;
      salvarOculto(proximo);
      return proximo;
    });
  }, []);

  const valor = useMemo(() => ({ oculto, alternar }), [oculto, alternar]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function usePrivacidade(): Privacidade {
  const valor = useContext(Ctx);
  if (!valor) throw new Error('usePrivacidade precisa estar dentro de PrivacidadeProvider');
  return valor;
}

export type FormatoPct = {
  /** Mostra "+" para valores positivos. Padrão: true. */
  sinal?: boolean;
  /** Casas decimais. Padrão: 2. */
  casas?: number;
};

export function useValores() {
  const { oculto } = usePrivacidade();

  return useMemo(() => ({
    oculto,
    brl: (n: number | null) =>
      n == null || isNaN(n) ? '-' : oculto ? MASCARA_BRL : brlOriginal(n),
    qtd: (n: number) => (oculto ? MASCARA_QTD : fmtQtd(n)),
    pct: (n: number | null, { sinal = true, casas = 2 }: FormatoPct = {}) =>
      n == null || isNaN(n)
        ? '-'
        : oculto
          ? MASCARA_PCT
          : `${sinal && n >= 0 ? '+' : ''}${n.toFixed(casas)}%`,
  }), [oculto]);
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`

Esperado: sem erros novos (o módulo ainda não é usado).

- [ ] **Step 3: Commit**

```bash
git add lib/privacidade.tsx
git commit -m "feat: add privacy provider for masking values"
```

---

### Task 2: Botão, header e montagem

**Files:**
- Create: `components/ui/privacidade-botao.tsx`
- Modify: `components/ui/page-header.tsx`
- Modify: `components/ui/app-shell.tsx`
- Modify: `components/Chat.tsx`

- [ ] **Step 1: Criar o botão**

```tsx
// components/ui/privacidade-botao.tsx
'use client';

import { EyeClosedLinear, EyeLinear } from 'solar-icon-set';
import { usePrivacidade } from '@/lib/privacidade';
import { IconeBotao } from '@/components/ui/icone-botao';

export function PrivacidadeBotao() {
  const { oculto, alternar } = usePrivacidade();
  const rotulo = oculto ? 'Mostrar valores' : 'Ocultar valores';

  return (
    <button
      type='button'
      onClick={alternar}
      aria-label={rotulo}
      title={rotulo}
      aria-pressed={oculto}
      className='grid size-10 shrink-0 place-items-center rounded-full text-text-secondary transition-[background-color,color,transform] duration-150 hover:bg-background-tertiary-hover hover:text-text-primary active:scale-95 active:bg-background-tertiary-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
    >
      {oculto ? <EyeClosedLinear size={22} aria-hidden /> : <EyeLinear size={22} aria-hidden />}
    </button>
  );
}
```

Não use `IconeBotao` aqui: o botão precisa de `aria-pressed`.

- [ ] **Step 2: Adicionar ao `PageHeader`**

No topo, importe `PrivacidadeBotao`. Adicione o prop `privacidade` (padrão `true`) na assinatura:

```tsx
export function PageHeader({ titulo, subtitulo, voltar, onVoltar, acoes, privacidade = true, className }: {
  titulo: string;
  subtitulo?: ReactNode;
  voltar?: boolean;
  onVoltar?: () => void;
  acoes?: ReactNode;
  privacidade?: boolean;
  className?: string;
}) {
```

No bloco de ações, renderize o botão antes de `acoes`:

```tsx
      <div className='flex shrink-0 flex-wrap items-center gap-2'>
        {privacidade ? <PrivacidadeBotao /> : null}
        {acoes}
      </div>
```

(Troque o `{acoes ? <div ...>{acoes}</div> : null}` atual por esse bloco sempre renderizado; sem `acoes` e com `privacidade` ainda aparece o olho.)

- [ ] **Step 3: Montar o provider no shell**

Em `components/ui/app-shell.tsx`, importe `PrivacidadeProvider` de `@/lib/privacidade` e envolva o retorno do `AppShell`:

```tsx
return (
  <PrivacidadeProvider>
    <Ctx.Provider value={{ abrirChat }}>
      {/* ...conteúdo atual do return... */}
    </Ctx.Provider>
  </PrivacidadeProvider>
);
```

Se o retorno atual já é um fragmento/`div`, envolva-o sem mudar o interior.

- [ ] **Step 4: Adicionar ao header do Chat**

Em `components/Chat.tsx`, importe `PrivacidadeBotao` e renderize no `Topo`, antes do botão “Nova conversa”:

```tsx
      <div className='flex shrink-0 items-center gap-1'>
        <PrivacidadeBotao />
        {/* botão Nova conversa e Fechar/Voltar existentes */}
      </div>
```

**Atenção:** `Chat` é carregado com `ssr: false`, mas o `PrivacidadeProvider` está no `AppShell`; o `Topo` é descendente dele, então o hook funciona. Se o `Chat` for usado fora do shell no futuro, ele precisa do provider.

- [ ] **Step 5: Verificar**

Run: `npx tsc --noEmit`

Esperado: sem erros. Abrir o app (se rodando) e conferir que o olho aparece no header de Carteira, Lançamentos, Análises e Conta, e no header do chat; alternar não deve quebrar nada ainda (os formatadores ainda não são usados).

- [ ] **Step 6: Commit**

```bash
git add components/ui/privacidade-botao.tsx components/ui/page-header.tsx components/ui/app-shell.tsx components/Chat.tsx
git commit -m "feat: add privacy toggle to headers"
```

---

### Task 3: Componentes de valor

**Files:**
- Modify: `components/ui/money.tsx`

- [ ] **Step 1: Ligar `Money`, `Delta` e `DeltaPill` ao contexto**

No topo: `import { useValores } from '@/lib/privacidade';`

`Money`:

```tsx
export function Money({ valor, tom = 'auto', className }: {
  valor: number | null;
  tom?: 'auto' | 'neutro' | 'sucesso' | 'erro';
  className?: string;
}) {
  const { oculto, brl } = useValores();
  const cor = oculto || tom === 'neutro'
    ? 'text-text-primary'
    : tom === 'sucesso'
      ? 'text-state-success-text'
      : tom === 'erro'
        ? 'text-text-error-primary'
        : valor == null
          ? 'text-text-primary'
          : valor >= 0
            ? 'text-state-success-text'
            : 'text-text-error-primary';

  return (
    <span
      className={cx('tabular-nums', cor, className)}
      aria-label={oculto ? 'Valor oculto' : undefined}
    >
      {brl(valor)}
    </span>
  );
}
```

`Delta`:

```tsx
export function Delta({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct } = useValores();
  if (valor == null) return <span className={cx('text-text-tertiary', className)}>-</span>;
  return (
    <span
      className={cx(
        'tabular-nums',
        oculto ? 'text-text-primary' : valor >= 0 ? 'text-state-success-text' : 'text-text-error-primary',
        className,
      )}
      aria-label={oculto ? 'Valor oculto' : undefined}
    >
      {pct(valor)}
    </span>
  );
}
```

`DeltaPill`:

```tsx
export function DeltaPill({ valor, className }: { valor: number | null; className?: string }) {
  const { oculto, pct } = useValores();

  if (valor == null) {
    return <span className={cx('inline-flex rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-tertiary', className)}>-</span>;
  }

  const positivo = valor >= 0;
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-caption-1-semibold tabular-nums',
        oculto
          ? 'bg-background-tertiary-default text-text-primary'
          : positivo
            ? 'bg-state-success-base text-state-success-text'
            : 'bg-background-tertiary-error text-text-error-primary',
        className,
      )}
      aria-label={oculto ? 'Valor oculto' : undefined}
    >
      {pct(valor)}
    </span>
  );
}
```

- [ ] **Step 2: Verificar**

Run: `npx tsc --noEmit`

Esperado: sem erros. Com o olho fechado, todos os usos de `Money`/`Delta`/`DeltaPill` já devem virar pontos e perder a cor de lucro/prejuízo.

- [ ] **Step 3: Commit**

```bash
git add components/ui/money.tsx
git commit -m "feat: mask money and delta components"
```

---

### Task 4: Carteira e lançamentos

**Files:**
- Modify: `components/Painel.tsx`
- Modify: `components/FormLancamento.tsx`

- [ ] **Step 1: Trocar os formatadores no `Painel`**

No topo do componente `Painel` (dentro do corpo, antes do primeiro uso), adicione:

```tsx
const v = useValores();
```

Substitua cada exibição:

| Local atual | De | Para |
|---|---|---|
| linha ~88 | `fmtQtd(m.saldo)` | `v.qtd(m.saldo)` |
| ~92 | `brl(m.anterior)` | `v.brl(m.anterior)` |
| ~93 | `brl(m.novo)` | `v.brl(m.novo)` |
| ~262 | `brl(primeiro.novo)` | `v.brl(primeiro.novo)` |
| ~668 | `fmtQtd(l.quantidade)` | `v.qtd(l.quantidade)` |
| ~669 | `brl(l.cotacao)` | `v.brl(l.cotacao)` |
| ~670 | `brl(l.valor)` | `v.brl(l.valor)` |
| ~697 | `fmtQtd(p.saldo)` | `v.qtd(p.saldo)` |
| ~698 | `brl(p.medio)` | `v.brl(p.medio)` |
| ~699 | `brl(p.cotacao)` | `v.brl(p.cotacao)` |
| ~700 | `brl(p.valorAtual)` | `v.brl(p.valorAtual)` |
| ~768 | `brl(atual)` | `v.brl(atual)` |
| ~781 | `<span className='tabular-nums'>{brl(investido)}</span>` | `<span className='tabular-nums'>{v.brl(investido)}</span>` |
| ~898 | `brl(l.valor)` | `v.brl(l.valor)` |
| ~910 | `fmtQtd(l.quantidade)` | `v.qtd(l.quantidade)` |
| ~911 | `brl(l.cotacao)` | `v.brl(l.cotacao)` |
| ~954 | `brl(p.valorAtual)` | `v.brl(p.valorAtual)` |
| ~964 | `fmtQtd(p.saldo)` | `v.qtd(p.saldo)` |
| ~965 | `brl(p.medio)` | `v.brl(p.medio)` |
| ~966 | `brl(p.cotacao)` | `v.brl(p.cotacao)` |
| ~977 | `brl(p.custo)` | `v.brl(p.custo)` |
| ~1094 | `brl(resumoAtual.antes.atual)` | `v.brl(resumoAtual.antes.atual)` |
| ~1095 | `brl(resumoAtual.depois.atual)` | `v.brl(resumoAtual.depois.atual)` |
| ~1099 | `brl(deltaAtualizacao)` | `v.brl(deltaAtualizacao)` |

Importe `useValores` de `@/lib/privacidade`. Remova `brl`/`fmtQtd` dos imports **somente** se o grep não encontrar mais usos no arquivo; se sobrar algum em cálculo (não exibição), mantenha.

Atenção especial às definições de colunas (`COLUNAS_LANCAMENTOS`/`COLUNAS_POSICOES`): elas são criadas dentro do componente, então podem usar `v`. Se alguma estiver fora do componente, mova para dentro ou receba os formatadores como parâmetro.

- [ ] **Step 2: `FormLancamento`**

O formulário mantém os inputs visíveis. Apenas o resultado calculado de venda (linha ~406, `<Money valor={resultadoVenda} .../>`) já fica mascarado por herança do componente `Money` — nenhuma mudança necessária. Confirme que não há `brl(`/`fmtQtd(` de exibição no arquivo além dos inputs.

- [ ] **Step 3: Verificar**

Run:

```sh
grep -n "brl(\|fmtQtd(" components/Painel.tsx
npx tsc --noEmit
```

Esperado: nenhum `brl(`/`fmtQtd(` restante no `Painel` (ou apenas em cálculo, com justificativa), e tsc sem erros.

- [ ] **Step 4: Commit**

```bash
git add components/Painel.tsx
git commit -m "feat: mask values in the wallet panel"
```

---

### Task 5: Ticker, dicas e análise

**Files:**
- Modify: `components/TickerPrecos.tsx`
- Modify: `components/DicasAnalise.tsx`
- Modify: `app/analise/page.tsx`

- [ ] **Step 1: `TickerPrecos`**

Importe `useValores` e adicione `const v = useValores();` no componente da faixa.

Troque:

```tsx
<span className='text-body-2-medium tabular-nums text-text-primary'>{brl(it.preco)}</span>
...
{it.variacao >= 0 ? '+' : ''}{it.variacao.toFixed(2)}%
```

por:

```tsx
<span className='text-body-2-medium tabular-nums text-text-primary'>{v.brl(it.preco)}</span>
...
<span className={v.oculto ? 'text-text-primary' : it.variacao >= 0 ? 'text-state-success-text' : 'text-text-error-primary'}>
  {v.pct(it.variacao)}
</span>
```

Se o `<span>` de variação já tem classes de cor, mantenha a estrutura e troque só a condição de cor para neutralizar quando `v.oculto`.

- [ ] **Step 2: `DicasAnalise`**

Importe `useValores`, adicione `const v = useValores();` no componente que monta as dicas e troque:

- linha ~39: `fmtQtd(saldo * 0.25)` → `v.qtd(saldo * 0.25)`
- linha ~164: `brl(a.precoAtual)` → `v.brl(a.precoAtual)`

Se a linha 39 estiver dentro de um `useMemo`/função fora do componente, passe `v.qtd` como dependência/parâmetro para o texto ser recalculado ao alternar.

- [ ] **Step 3: `app/analise/page.tsx`**

Importe `useValores` e adicione `const v = useValores();` no componente da página.

Substituições:

| Local | De | Para |
|---|---|---|
| ~52 | `{valor >= 0 ? '+' : ''}{valor.toFixed(2)}%` | `{v.pct(valor)}` |
| ~83 | `brl(a.precoAtual)` | `v.brl(a.precoAtual)` |
| ~84 | `brl(a.precoMedio)` | `v.brl(a.precoMedio)` |
| ~88 | `a.peso.toFixed(1)%` | `v.pct(a.peso, { sinal: false, casas: 1 })` |
| ~94 | `fmtQtd(a.saldo)` | `v.qtd(a.saldo)` |
| ~94 | `brl(a.valorAtual)` | `v.brl(a.valorAtual)` |
| ~105 | `brl(a.suporte)` | `v.brl(a.suporte)` |
| ~109 | `brl(a.resistencia)` | `v.brl(a.resistencia)` |

Mantenha visíveis: `a.confianca` (% de confiança), RSI e a barra de confiança — não revelam posição nem desempenho da carteira.

Se a função de variação (linha ~52) estiver fora do componente, passe `pct` como parâmetro ou mova a função para dentro.

- [ ] **Step 4: Verificar**

Run:

```sh
grep -n "brl(\|fmtQtd(\|toFixed(.*)%" components/TickerPrecos.tsx components/DicasAnalise.tsx app/analise/page.tsx
npx tsc --noEmit
```

Esperado: nenhum uso de exibição restante (fora de `v.pct` e de números não financeiros) e tsc sem erros.

- [ ] **Step 5: Commit**

```bash
git add components/TickerPrecos.tsx components/DicasAnalise.tsx app/analise/page.tsx
git commit -m "feat: mask values in prices and analysis"
```

---

### Task 6: Cards do chat

**Files:**
- Modify: `components/ChatBlocos.tsx`

- [ ] **Step 1: Trocar os formatadores**

Importe `useValores` e adicione `const v = useValores();` em cada componente que exibe valores (`CardLancamento`, `CardConfirmacao`, `CardCarteira`, `CardCotacoes` — confira os nomes reais no arquivo).

Substituições:

- `fmtQtd(b.quantidade)` → `v.qtd(b.quantidade)`
- `brl(b.valor)` → `v.brl(b.valor)`
- `brl(b.cotacao)` → `v.brl(b.cotacao)`
- `brl(b.realizado)` → `v.brl(b.realizado)`
- `fmtQtd(p.saldo)` → `v.qtd(p.saldo)`
- `brl(p.valorAtual)` → `v.brl(p.valorAtual)`
- `brl(p.precoMedio)` → `v.brl(p.precoMedio)`
- `brl(p.cotacao)` → `v.brl(p.cotacao)`
- `brl(it.preco)` → `v.brl(it.preco)`
- `p.lucroPct.toFixed(2)%` → `v.pct(p.lucroPct)`
- `<Money valor={p.lucro} />` permanece (já mascara)

O texto livre da conversa não é tocado.

- [ ] **Step 2: Verificar**

Run:

```sh
grep -n "brl(\|fmtQtd(\|toFixed(.*)%" components/ChatBlocos.tsx
npx tsc --noEmit
```

Esperado: só `v.brl`/`v.qtd`/`v.pct` e o `<Money>`.

- [ ] **Step 3: Commit**

```bash
git add components/ChatBlocos.tsx
git commit -m "feat: mask values in chat cards"
```

---

### Task 7: Documentação e verificação final

**Files:**
- Modify: `AGENTS.md`

- [ ] **Step 1: Cobertura**

Run:

```sh
grep -rn "brl(\|fmtQtd(\|toFixed(.*)%" app components --include=*.tsx | grep -v "v\.\(brl\|qtd\|pct\)"
```

Esperado: nenhum uso de exibição fora de `lib/privacidade.tsx` e dos inputs de `FormLancamento`. Qualquer sobra precisa ser justificada (cálculo, não exibição) ou convertida.

- [ ] **Step 2: Documentar no `AGENTS.md`**

Adicione em **Convenções de código** (ou logo após a seção **Tema**):

```md
## Privacidade de valores

- O “olho” no `PageHeader` e no header do chat alterna
  `mywallet:valores-ocultos` (preferência do dispositivo)
- Toda exibição de valor monetário/quantidade/percentual usa
  `useValores()` de `lib/privacidade.tsx` (`v.brl`, `v.qtd`, `v.pct`), nunca
  `brl`/`fmtQtd`/`toFixed` direto no JSX
- `Money`, `Delta` e `DeltaPill` já consultam o contexto; use-os quando possível
- Valores ocultos não mantêm cor de lucro/prejuízo; inputs de formulário
  continuam visíveis; texto livre do chat não é mascarado
```

- [ ] **Step 3: Verificação final**

Run:

```sh
npx tsc --noEmit
npm run build 2>&1 | tail -25
```

Esperado: 0 erros; build ok; rotas presentes.

- [ ] **Step 4: Checklist manual**

- [ ] Carteira: patrimônio, cards, tabelas, dialogs de preço/histórico, ticker
- [ ] Lançamentos: tabela e detalhes
- [ ] Análises: variações, preço médio, peso, faixas, saldo/valor
- [ ] Conta (sem valores) e formulário de lançamento editável
- [ ] Chat: cards mascarados, texto legível, nos 3 modos
- [ ] Alternar em uma tela, navegar, recarregar e abrir duas abas
- [ ] Tema claro/escuro, mobile, leitor de tela, print
- [ ] Cores de lucro/prejuízo neutralizadas enquanto oculto

- [ ] **Step 5: Commit**

```bash
git add AGENTS.md
git commit -m "docs: document the value privacy toggle"
```

---

## Notas de execução

- `useValores()` sempre dentro de componente client; as páginas do app já são client.
- Não mascarar `title`/`aria-label` de navegação, só valores exibidos.
- `pct` aceita `{ sinal: false, casas: 1 }` para pesos e variações sem sinal.
- Se um helper de formatação estiver fora do componente (função de módulo), passe o formatador como parâmetro em vez de criar um segundo caminho de mascaramento.
