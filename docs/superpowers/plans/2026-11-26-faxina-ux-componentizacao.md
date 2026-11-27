# Faxina geral, componentização e nova UX — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reprojetar a UX do MyWallet com navegação persistente, primitivas compartilhadas, loading/feedback consistentes e visual coeso em desktop e mobile, sem alterar regras de negócio.

**Architecture:** Três fases — (1) base com primitivas em `components/ui/` e `AppShell`; (2) migração tela por tela; (3) remoção do CSS legado. Cada tarefa compila e é navegável por si só.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind v4 + BoardUI (tokens em `styles/theme.css`), `react-aria-components`, `@remixicon/react`, Supabase.

**Adaptação de verificação:** o projeto não tem suíte de testes nem script de lint. Por decisão do usuário, não inventamos framework. Cada tarefa substitui o ciclo TDD por: implementar → `npx tsc --noEmit` → `npm run build` → teste manual da rota. Onde houver lógica pura nova (ex.: config de colunas), a checagem é por inspeção de tipos do `tsc`.

---

## File structure

```
components/ui/
  app-shell.tsx          shell autenticado (sidebar, bottom nav, chat panel)
  shell-gate.tsx         decide entre Login puro e AppShell por sessão/rota
  page-header.tsx        título + subtítulo + voltar + ações
  surface.tsx            card/painel padrão
  stat.tsx               métrica (rótulo/valor/hint)
  money.tsx              Money (brl) + Delta (%)
  skeleton.tsx           Skeleton + SkeletonLinhas
  empty-state.tsx        vazio com ícone e CTA
  spinner.tsx            spinner inline
  toast.tsx              ToastProvider + useToast
  segmented-control.tsx  abas/alternância acessível
  dialog.tsx             modal acessível (react-aria-components)
  campo-sugestoes.tsx    input com chips de sugestões
  data-view.tsx          tabela (≥md) / cards (<md) a partir de colunas
```

Arquivos grandes alterados: `app/layout.tsx`, `components/Painel.tsx`,
`components/FormLancamento.tsx`, `components/Chat.tsx`,
`components/ChatBlocos.tsx`, `app/conta/page.tsx`,
`app/redefinir-senha/page.tsx`, `app/assistente/page.tsx`,
`components/TickerPrecos.tsx`, `app/globals.css`, `AGENTS.md`.

Intocados: `lib/carteira.ts`, `lib/supabase.ts`, `lib/util.ts`,
`lib/chat-blocos.ts`, `app/api/**`, `lib/coingecko.ts`.

---

### Task 1: Toast global

**Files:**
- Create: `components/ui/toast.tsx`
- Modify: `app/layout.tsx:16-27`

- [ ] **Step 1: Criar o provider de toasts**

`components/ui/toast.tsx`:

```tsx
'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { RiCheckLine, RiCloseLine, RiErrorWarningLine, RiInformationLine } from '@remixicon/react';
import { cx } from '@/utils/cx';

type Tom = 'sucesso' | 'erro' | 'info';
type Toast = { id: number; tom: Tom; texto: string };

const Ctx = createContext<{ mostrar: (texto: string, tom?: Tom) => void } | null>(null);

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast precisa estar dentro de ToastProvider');
  return ctx;
}

const ICONE: Record<Tom, typeof RiCheckLine> = {
  sucesso: RiCheckLine,
  erro: RiErrorWarningLine,
  info: RiInformationLine,
};

const ESTILO: Record<Tom, string> = {
  sucesso: 'border-state-success-base text-state-success-text',
  erro: 'border-border-error-default text-text-error-primary',
  info: 'border-border-button-default text-text-primary',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const remover = useCallback((id: number) => {
    setToasts((atuais) => atuais.filter((t) => t.id !== id));
  }, []);

  const mostrar = useCallback((texto: string, tom: Tom = 'info') => {
    const id = ++seq.current;
    setToasts((atuais) => [...atuais.slice(-2), { id, tom, texto }]);
    window.setTimeout(() => remover(id), 4000);
  }, [remover]);

  const valor = useMemo(() => ({ mostrar }), [mostrar]);

  return (
    <Ctx.Provider value={valor}>
      {children}
      <div
        aria-live='polite'
        className='pointer-events-none fixed inset-x-4 top-4 z-[80] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-6 sm:items-end'
      >
        {toasts.map((t) => {
          const Icone = ICONE[t.tom];
          return (
            <div
              key={t.id}
              role='status'
              className={cx(
                'pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-xl border bg-background-primary-default px-3.5 py-3 text-body-2-regular shadow-lg',
                ESTILO[t.tom],
              )}
            >
              <Icone size={18} className='mt-0.5 shrink-0' aria-hidden />
              <span className='min-w-0 flex-1 text-text-primary'>{t.texto}</span>
              <button
                type='button'
                onClick={() => remover(t.id)}
                aria-label='Fechar aviso'
                className='-me-1 grid size-6 shrink-0 place-items-center rounded-md text-text-tertiary transition hover:bg-background-tertiary-hover hover:text-text-primary'
              >
                <RiCloseLine size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
```

- [ ] **Step 2: Montar no layout raiz**

Em `app/layout.tsx`, importar `ToastProvider` e envolver `<body>`:

```tsx
import { ToastProvider } from '@/components/ui/toast';
// ...
<body className='bg-background-full text-text-primary antialiased'>
  <ToastProvider>{children}</ToastProvider>
</body>
```

- [ ] **Step 3: Verificar**

```sh
npx tsc --noEmit
npm run build
```

Esperado: build passa e a lista de rotas continua a mesma.

- [ ] **Step 4: Commit**

```sh
git add components/ui/toast.tsx app/layout.tsx
git commit -m "feat: add global toast feedback"
```

---

### Task 2: Primitivas estáticas (Surface, Stat, Money, Skeleton, EmptyState, Spinner)

**Files:**
- Create: `components/ui/surface.tsx`
- Create: `components/ui/stat.tsx`
- Create: `components/ui/money.tsx`
- Create: `components/ui/skeleton.tsx`
- Create: `components/ui/empty-state.tsx`
- Create: `components/ui/spinner.tsx`

- [ ] **Step 1: Criar `surface.tsx`**

```tsx
import type { ComponentProps } from 'react';
import { cx } from '@/utils/cx';

export function Surface({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cx('rounded-3xl border border-border-button-default bg-background-secondary-default shadow-card', className)}
      {...props}
    />
  );
}
```

- [ ] **Step 2: Criar `money.tsx`**

```tsx
import { brl } from '@/lib/supabase';
import { cx } from '@/utils/cx';

export function Money({ valor, tom = 'auto', className }: {
  valor: number | null;
  tom?: 'auto' | 'neutro' | 'sucesso' | 'erro';
  className?: string;
}) {
  const cor = tom === 'neutro'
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
  return <span className={cx('tabular-nums', cor, className)}>{brl(valor)}</span>;
}

export function Delta({ valor, className }: { valor: number | null; className?: string }) {
  if (valor == null) return <span className={cx('text-text-tertiary', className)}>-</span>;
  return (
    <span className={cx('tabular-nums font-medium', valor >= 0 ? 'text-state-success-text' : 'text-text-error-primary', className)}>
      {valor >= 0 ? '+' : ''}{valor.toFixed(2)}%
    </span>
  );
}
```

- [ ] **Step 3: Criar `stat.tsx`**

```tsx
import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

export function Stat({ rotulo, valor, hint, className }: {
  rotulo: string;
  valor: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('min-w-0', className)}>
      <p className='text-body-2-regular text-text-tertiary'>{rotulo}</p>
      <p className='mt-0.5 text-title-2-semibold text-text-primary'>{valor}</p>
      {hint ? <p className='mt-0.5 text-body-2-regular text-text-tertiary'>{hint}</p> : null}
    </div>
  );
}
```

- [ ] **Step 4: Criar `skeleton.tsx`**

```tsx
import { cx } from '@/utils/cx';

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('block animate-pulse rounded-lg bg-background-tertiary-default motion-reduce:animate-none', className)}
    />
  );
}

export function SkeletonLinhas({ linhas = 4 }: { linhas?: number }) {
  return (
    <div className='flex flex-col gap-2' aria-label='Carregando'>
      {Array.from({ length: linhas }).map((_, i) => (
        <Skeleton key={i} className='h-12 w-full' />
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Criar `empty-state.tsx`**

```tsx
import type { ComponentType, ReactNode } from 'react';
import { cx } from '@/utils/cx';

type Icone = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function EmptyState({ icone: Icone, titulo, descricao, children, className }: {
  icone: Icone;
  titulo: string;
  descricao?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col items-center rounded-2xl border border-dashed border-border-button-default bg-background-secondary-default px-6 py-12 text-center', className)}>
      <div className='mb-3 grid size-11 place-items-center rounded-2xl bg-background-tertiary-default text-text-tertiary'>
        <Icone className='size-5' aria-hidden />
      </div>
      <p className='text-body-medium text-text-primary'>{titulo}</p>
      {descricao ? <p className='mt-1 max-w-sm text-body-2-regular text-text-tertiary'>{descricao}</p> : null}
      {children ? <div className='mt-4 flex flex-wrap justify-center gap-2'>{children}</div> : null}
    </div>
  );
}
```

- [ ] **Step 6: Criar `spinner.tsx`**

```tsx
import { RiLoader4Line } from '@remixicon/react';
import { cx } from '@/utils/cx';

export function Spinner({ className }: { className?: string }) {
  return <RiLoader4Line aria-hidden className={cx('size-4 shrink-0 animate-spin motion-reduce:animate-none', className)} />;
}
```

- [ ] **Step 7: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
git add components/ui
git commit -m "feat: add shared ui primitives"
```

---

### Task 3: PageHeader e SegmentedControl

**Files:**
- Create: `components/ui/page-header.tsx`
- Create: `components/ui/segmented-control.tsx`

- [ ] **Step 1: Criar `page-header.tsx`**

```tsx
import type { ReactNode } from 'react';
import { RiArrowLeftLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { cx } from '@/utils/cx';

export function PageHeader({ titulo, subtitulo, voltar, onVoltar, acoes, className }: {
  titulo: string;
  subtitulo?: ReactNode;
  voltar?: boolean;
  onVoltar?: () => void;
  acoes?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cx('mb-5 flex flex-wrap items-start justify-between gap-3', className)}>
      <div className='flex min-w-0 items-start gap-2.5'>
        {voltar ? (
          <Button variant='secondary' size='small' iconOnly leadingIcon={RiArrowLeftLine} onClick={onVoltar} aria-label='Voltar' />
        ) : null}
        <div className='min-w-0'>
          <h1 className='truncate text-title-2-semibold text-text-primary'>{titulo}</h1>
          {subtitulo ? <div className='mt-0.5 text-body-2-regular text-text-tertiary'>{subtitulo}</div> : null}
        </div>
      </div>
      {acoes ? <div className='flex flex-wrap items-center gap-2'>{acoes}</div> : null}
    </header>
  );
}
```

- [ ] **Step 2: Criar `segmented-control.tsx`**

```tsx
'use client';

import type { ComponentType } from 'react';
import { cx } from '@/utils/cx';

type Icone = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function SegmentedControl<T extends string>({ valor, opcoes, onChange, rotulo, className }: {
  valor: T;
  opcoes: { valor: T; rotulo: string; icone?: Icone }[];
  onChange: (valor: T) => void;
  rotulo: string;
  className?: string;
}) {
  return (
    <div role='tablist' aria-label={rotulo} className={cx('inline-flex rounded-xl bg-background-tertiary-default p-1', className)}>
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type='button'
            role='tab'
            aria-selected={ativo}
            onClick={() => onChange(o.valor)}
            className={cx(
              'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-body-2-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
              ativo ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary',
            )}
          >
            {o.icone ? <o.icone className='size-4' aria-hidden /> : null}
            {o.rotulo}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
git add components/ui/page-header.tsx components/ui/segmented-control.tsx
git commit -m "feat: add page header and segmented control"
```

---

### Task 4: Dialog acessível e campo com sugestões

**Files:**
- Create: `components/ui/dialog.tsx`
- Create: `components/ui/campo-sugestoes.tsx`

- [ ] **Step 1: Criar `dialog.tsx`**

```tsx
'use client';

import type { ReactNode } from 'react';
import { Dialog as AriaDialog, Modal, ModalOverlay } from 'react-aria-components';
import { cx } from '@/utils/cx';

export function Dialog({ aberto, onFechar, titulo, children, className }: {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <ModalOverlay
      isOpen={aberto}
      onOpenChange={(v) => { if (!v) onFechar(); }}
      className='fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4 backdrop-blur-[2px]'
    >
      <Modal
        className={cx(
          'max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-2xl outline-none',
          className,
        )}
      >
        <AriaDialog aria-label={titulo} className='outline-none'>
          <h2 className='text-title-3-semibold text-text-primary'>{titulo}</h2>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
```

- [ ] **Step 2: Criar `campo-sugestoes.tsx`**

```tsx
'use client';

import { Input } from '@/components/base/input/input';

export function CampoSugestoes({ label, value, onChange, sugestoes, placeholder, hint }: {
  label: string;
  value: string;
  onChange: (valor: string) => void;
  sugestoes: string[];
  placeholder?: string;
  hint?: string;
}) {
  const termo = value.trim().toLowerCase();
  const filtradas = sugestoes
    .filter((s) => s && s.toLowerCase() !== termo && (!termo || s.toLowerCase().includes(termo)))
    .slice(0, 6);

  return (
    <div>
      <Input
        label={label}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        hint={hint}
        autoComplete='off'
      />
      {filtradas.length > 0 ? (
        <div className='mt-1.5 flex flex-wrap gap-1.5'>
          {filtradas.map((s) => (
            <button
              key={s}
              type='button'
              onClick={() => onChange(s)}
              className='rounded-full border border-border-button-default px-2.5 py-1 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 3: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
git add components/ui/dialog.tsx components/ui/campo-sugestoes.tsx
git commit -m "feat: add accessible dialog and suggestion field"
```

---

### Task 5: DataView (tabela no desktop, cards no mobile)

**Files:**
- Create: `components/ui/data-view.tsx`

- [ ] **Step 1: Criar o componente**

```tsx
'use client';

import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

export type Coluna<T> = {
  chave: string;
  titulo: string;
  render: (item: T) => ReactNode;
  alinhamento?: 'esquerda' | 'direita';
  /** Coluna exibida no topo do card (mobile). */
  principal?: boolean;
};

export function DataView<T>({ itens, colunas, chave, acoes, className }: {
  itens: T[];
  colunas: Coluna<T>[];
  chave: (item: T) => string;
  acoes?: (item: T) => ReactNode;
  className?: string;
}) {
  const principais = colunas.filter((c) => c.principal);
  const detalhes = colunas.filter((c) => !c.principal);

  return (
    <div className={className}>
      <div className='hidden overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default md:block'>
        <table className='w-full border-collapse'>
          <thead>
            <tr className='border-b border-separator-border bg-background-tertiary-default'>
              {colunas.map((c) => (
                <th
                  key={c.chave}
                  className={cx(
                    'whitespace-nowrap px-4 py-2.5 text-caption-1-semibold text-text-tertiary',
                    c.alinhamento === 'direita' ? 'text-right' : 'text-left',
                  )}
                >
                  {c.titulo}
                </th>
              ))}
              {acoes ? <th className='w-24 px-4 py-2.5'><span className='sr-only'>Ações</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {itens.map((item) => (
              <tr key={chave(item)} className='border-b border-separator-border transition-colors last:border-0 hover:bg-background-tertiary-hover'>
                {colunas.map((c) => (
                  <td
                    key={c.chave}
                    className={cx(
                      'px-4 py-3 text-body-2-regular text-text-primary',
                      c.alinhamento === 'direita' ? 'text-right tabular-nums' : 'text-left',
                    )}
                  >
                    {c.render(item)}
                  </td>
                ))}
                {acoes ? <td className='px-4 py-2'><div className='flex justify-end gap-1'>{acoes(item)}</div></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className='grid grid-cols-1 gap-3 md:hidden'>
        {itens.map((item) => (
          <div key={chave(item)} className='rounded-2xl border border-border-button-default bg-background-secondary-default p-4 shadow-card'>
            {principais.map((c) => <div key={c.chave} className='mb-3'>{c.render(item)}</div>)}
            <dl className='grid grid-cols-2 gap-x-4 gap-y-2.5'>
              {detalhes.map((c) => (
                <div key={c.chave} className='min-w-0'>
                  <dt className='text-caption-1-regular text-text-tertiary'>{c.titulo}</dt>
                  <dd className='truncate text-body-2-medium text-text-primary'>{c.render(item)}</dd>
                </div>
              ))}
            </dl>
            {acoes ? <div className='mt-4 flex gap-2'>{acoes(item)}</div> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
git add components/ui/data-view.tsx
git commit -m "feat: add responsive data view"
```

---

### Task 6: Refatorar o Chat para Tailwind e modo painel

**Files:**
- Modify: `components/Chat.tsx` (todo o JSX de `return`, linhas 204-307)
- Modify: `components/ChatBlocos.tsx` (classes legadas)
- Modify: `components/TickerPrecos.tsx` (classes legadas)

- [ ] **Step 1: Atualizar tipos e wrapper do Chat**

Em `components/Chat.tsx`, importar `Fi`? Não — apenas:

```tsx
import { cx } from '@/utils/cx';
import { Spinner } from '@/components/ui/spinner';
import { Surface } from '@/components/ui/surface';
```

Trocar `ChatProps` por:

```tsx
type ChatProps = {
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
  painel?: boolean;
};
```

Assinatura:

```tsx
export default function Chat({ aberto = true, onFechar = () => {}, onMudou = () => {}, pagina = false, painel = false }: ChatProps) {
```

- [ ] **Step 2: Substituir o wrapper retornado**

```tsx
const raiz = pagina
  ? 'fixed inset-0 z-50 flex flex-col bg-background-full'
  : painel
    ? 'fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-separator-border sm:shadow-2xl'
    : 'fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-2xl';

if (!pagina && !aberto) return null;
```

Substituir `<div className={`chat...`}>` por `<div className={raiz}>`.

- [ ] **Step 3: Trocar as classes internas legadas**

No modo `pagina`, centralizar o conteúdo: adicionar
`pagina ? 'mx-auto w-full max-w-3xl' : ''` ao topo, à área de mensagens e ao
composer (mesmo comportamento do CSS `.chat.pagina` antigo).

- topo: `className='flex items-center justify-between gap-3 border-b border-separator-border px-4 py-3'`
- título: `className='flex items-center gap-2.5'`
- selo: `className='grid size-8 place-items-center rounded-lg bg-accent-600 text-white'`
- mensagens: `className='flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4'` + `role='log'` + `aria-label='Conversa com o assistente'`
- bolha do assistente: `className='max-w-[85%] self-start rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5 text-body-regular text-text-primary'`
- bolha do usuário: `className='max-w-[85%] self-end rounded-2xl rounded-br-sm bg-accent-600 px-3.5 py-2.5 text-body-regular text-white'`
- bolha de erro: adicionar `!bg-background-tertiary-error !text-text-error-primary`
- sugestões: `<div className='flex flex-col items-start gap-2'>` e botões com `h-auto justify-start whitespace-normal py-2 text-left`
- anexo: `className='flex items-center gap-2.5 border-t border-separator-border px-3 py-2 text-body-2-regular text-text-tertiary'`
- composer: `className='flex items-center gap-2 border-t border-separator-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'`
- input do composer: `className='h-9 min-w-0 flex-1 rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent placeholder:text-text-tertiary focus-visible:ring-border-focus-ring'`
- botão "ir para o fim": `className='absolute bottom-[4.5rem] right-3 z-10 grid size-9 place-items-center rounded-full border border-border-button-default bg-background-primary-default shadow-lg'`
- "digitando": manter os `<i />` e animação via `animate-bounce` com atrasos:

```tsx
{enviando && (
  <div className='max-w-[85%] self-start rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5'>
    <span className='flex items-center gap-1' aria-label='Assistente digitando'>
      <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:0ms]' />
      <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:150ms]' />
      <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:300ms]' />
    </span>
  </div>
)}
```

- [ ] **Step 4: Converter `ChatBlocos.tsx`**

Trocar `'use client'` imports: adicionar `import { Money } from '@/components/ui/money';`
e remover usos de `className='lucro'`/`'prejuizo'`. Manter `brl` para os demais
valores.

Trocar `className='chat-bloco'` por:

```tsx
className='self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'
```

Trocar os cartões internos `chat-bloco-posicao*` por:

```tsx
<div className='flex flex-col gap-1'>
  <div className='flex items-center justify-between gap-2 text-caption-1-regular'>
    <strong className='text-text-primary'>{p.simbolo}</strong>
    <span className='truncate text-text-tertiary'>{p.plataforma}</span>
  </div>
  <div className='text-title-3-semibold'>
    <Money valor={p.lucro} />
    {p.lucroPct != null ? <small className='ms-1 text-caption-1-regular text-text-tertiary'>({p.lucroPct.toFixed(2)}%)</small> : null}
  </div>
  <div className='grid grid-cols-2 gap-x-3 gap-y-1 text-caption-1-regular'>
    <div className='flex flex-col'><span className='text-text-tertiary'>Saldo</span><strong className='truncate'>{fmtQtd(p.saldo)}</strong></div>
    <div className='flex flex-col'><span className='text-text-tertiary'>Valor</span><strong className='truncate'>{brl(p.valorAtual)}</strong></div>
    <div className='flex flex-col'><span className='text-text-tertiary'>Preço médio</span><strong className='truncate'>{brl(p.precoMedio)}</strong></div>
    <div className='flex flex-col'><span className='text-text-tertiary'>Cotação</span><strong className='truncate'>{brl(p.cotacao)}</strong></div>
  </div>
</div>
```

Na confirmação, trocar `divide-y`/classes legadas por:

```tsx
<div className='grid gap-1 text-body-2-regular'>
  <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Tipo</span><strong>...</strong></div>
  {/* repetir para Ativo, Plataforma, Quantidade, Valor, Cotação */}
</div>
```

- [ ] **Step 5: Converter `TickerPrecos.tsx`**

```tsx
'use client';

import { brl } from '@/lib/supabase';

export type ItemTicker = { simbolo: string; preco: number; variacao: number | null };

export default function TickerPrecos({ itens }: { itens: ItemTicker[] }) {
  if (!itens.length) return null;

  const grupo = (oculto: boolean) => (
    <div className='flex shrink-0 items-center gap-6 pr-6' aria-hidden={oculto || undefined}>
      {itens.map((it) => (
        <div key={it.simbolo} className='flex items-center gap-2 whitespace-nowrap'>
          <span className='text-body-2-semibold text-text-primary'>{it.simbolo}</span>
          <span className='text-body-2-regular tabular-nums text-text-secondary'>{brl(it.preco)}</span>
          {it.variacao != null ? (
            <span className={`text-caption-1-semibold tabular-nums ${it.variacao >= 0 ? 'text-state-success-text' : 'text-text-error-primary'}`}>
              {it.variacao >= 0 ? '+' : ''}{it.variacao.toFixed(2)}%
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );

  return (
    <div className='group mb-4 overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default py-2.5'>
      <div className='ticker-track group-hover:[animation-play-state:paused]'>
        {grupo(false)}
        {grupo(true)}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
git add components/Chat.tsx components/ChatBlocos.tsx components/TickerPrecos.tsx
git commit -m "refactor: move chat and ticker to design tokens"
```

---

### Task 7: AppShell, ShellGate e layout

**Files:**
- Create: `components/ui/app-shell.tsx`
- Create: `components/ui/shell-gate.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/assistente/page.tsx`
- Modify: `app/conta/page.tsx`
- Modify: `components/FormLancamento.tsx` (só remover header duplicado na Task 10)
- Modify: `components/FormCotacao.tsx` (só remover header duplicado na Task 10)

- [ ] **Step 1: Criar `app-shell.tsx`**

```tsx
'use client';

import { createContext, useContext, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { RiAddLine, RiSparklingLine, RiUser3Line, RiWallet3Line } from '@remixicon/react';
import { supabase } from '@/lib/supabase';
import { limparCache } from '@/lib/cache';
import { cx } from '@/utils/cx';
import Chat from '@/components/Chat';

const NAV = [
  { href: '/', rotulo: 'Carteira', Icone: RiWallet3Line },
  { href: '/assistente', rotulo: 'Assistente', Icone: RiSparklingLine },
  { href: '/conta', rotulo: 'Conta', Icone: RiUser3Line },
];

const Ctx = createContext<{ abrirChat: () => void }>({ abrirChat: () => {} });
export const useShell = () => useContext(Ctx);

export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [chatAberto, setChatAberto] = useState(false);

  const ativo = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  async function sair() {
    limparCache();
    await supabase.auth.signOut();
    router.replace('/');
  }

  return (
    <Ctx.Provider value={{ abrirChat: () => setChatAberto(true) }}>
      <aside className='fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-separator-border bg-background-secondary-default px-3 py-5 lg:flex'>
        <Link href='/' className='mb-6 flex items-center gap-2.5 rounded-xl px-2 py-1.5'>
          <span className='grid size-9 place-items-center rounded-xl bg-accent-600 text-white'><RiWallet3Line size={18} /></span>
          <span>
            <span className='block text-title-3-semibold text-text-primary'>MyWallet</span>
            <span className='block max-w-[10rem] truncate text-caption-1-regular text-text-tertiary'>{email}</span>
          </span>
        </Link>

        <nav aria-label='Principal' className='flex flex-col gap-1'>
          {NAV.map(({ href, rotulo, Icone }) => (
            <Link
              key={href}
              href={href}
              aria-current={ativo(href) ? 'page' : undefined}
              className={cx(
                'flex items-center gap-2.5 rounded-xl px-3 py-2 text-body-2-medium transition-colors',
                ativo(href) ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:bg-background-tertiary-hover hover:text-text-primary',
              )}
            >
              <Icone size={18} aria-hidden />
              {rotulo}
            </Link>
          ))}
        </nav>

        <Link href='/nova' className='mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-accent-600 px-3 py-2.5 text-body-2-medium text-white shadow-sm transition hover:opacity-90'>
          <RiAddLine size={18} aria-hidden />
          Novo lançamento
        </Link>

        <button
          type='button'
          onClick={() => setChatAberto(true)}
          className='mt-2 flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-body-2-medium text-text-tertiary transition hover:bg-background-tertiary-hover hover:text-text-primary'
        >
          <RiSparklingLine size={18} aria-hidden />
          Abrir assistente
        </button>

        <div className='mt-auto pt-4'>
          <button
            type='button'
            onClick={sair}
            className='w-full rounded-xl px-3 py-2 text-left text-body-2-medium text-text-tertiary transition hover:bg-background-tertiary-hover hover:text-text-primary'
          >
            Sair
          </button>
        </div>
      </aside>

      <div className='lg:pl-60'>
        <div className='mx-auto w-full max-w-[1180px] px-4 pb-28 pt-5 lg:px-8 lg:pb-16 lg:pt-9'>{children}</div>
      </div>

      <nav
        aria-label='Navegação principal'
        className='fixed inset-x-0 bottom-0 z-40 border-t border-separator-border bg-background-primary-default pb-[env(safe-area-inset-bottom)] lg:hidden'
      >
        <div className='grid grid-cols-4 items-end px-2'>
          {NAV.slice(0, 2).map(({ href, rotulo, Icone }) => (
            <Link key={href} href={href} aria-current={ativo(href) ? 'page' : undefined}
              className={cx('flex flex-col items-center gap-0.5 py-2 text-caption-1-medium', ativo(href) ? 'text-accent-600' : 'text-text-tertiary')}>
              <Icone size={20} aria-hidden />
              {rotulo}
            </Link>
          ))}

          <Link href='/nova' aria-label='Novo lançamento' className='flex flex-col items-center pb-1.5'>
            <span className='-mt-5 grid size-12 place-items-center rounded-full bg-accent-600 text-white shadow-lg ring-4 ring-background-primary-default'>
              <RiAddLine size={24} aria-hidden />
            </span>
            <span className='mt-0.5 text-caption-1-medium text-text-tertiary'>Novo</span>
          </Link>

          <Link href='/conta' aria-current={ativo('/conta') ? 'page' : undefined}
            className={cx('flex flex-col items-center gap-0.5 py-2 text-caption-1-medium', ativo('/conta') ? 'text-accent-600' : 'text-text-tertiary')}>
            <RiUser3Line size={20} aria-hidden />
            Conta
          </Link>
        </div>
      </nav>

      {chatAberto ? (
        <Chat
          aberto
          painel
          onFechar={() => setChatAberto(false)}
          onMudou={() => window.dispatchEvent(new Event('mywallet:atualizar-dados'))}
        />
      ) : null}
    </Ctx.Provider>
  );
}
```

- [ ] **Step 2: Criar `shell-gate.tsx`**

```tsx
'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { limparCache } from '@/lib/cache';
import { AppShell } from '@/components/ui/app-shell';
import { Skeleton } from '@/components/ui/skeleton';

const SEM_SHELL = ['/redefinir-senha'];

export function ShellGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCarregando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') router.replace('/redefinir-senha');
      if (!s) limparCache();
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  if (carregando) {
    return (
      <div className='flex min-h-dvh items-center justify-center px-4'>
        <div className='w-full max-w-sm space-y-3'>
          <Skeleton className='mx-auto size-12 rounded-2xl' />
          <Skeleton className='mx-auto h-6 w-40' />
          <Skeleton className='h-40 w-full rounded-3xl' />
        </div>
      </div>
    );
  }

  if (SEM_SHELL.includes(pathname) || !session) return <>{children}</>;
  return <AppShell email={session.user.email ?? ''}>{children}</AppShell>;
}
```

- [ ] **Step 3: Simplificar `app/page.tsx`**

Como o `ShellGate` já observa a sessão e o `Painel` deixa de ter header próprio, `app/page.tsx` fica só com a decisão Login/Painel (mantém `useEffect` de prefetch):

```tsx
'use client';

import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import Login from '@/components/Login';
import Painel from '@/components/Painel';

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCarregando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (carregando) return null;
  return session ? <Painel email={session.user.email ?? ''} /> : <Login />;
}
```

- [ ] **Step 4: Atualizar `app/layout.tsx`**

```tsx
import '@/styles/globals.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@/components/ui/toast';
import { ShellGate } from '@/components/ui/shell-gate';

export const metadata: Metadata = {
  title: 'MyWallet',
  description: 'Acompanhe suas criptos e veja lucro ou prejuízo',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='pt-BR' suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}",
          }}
        />
      </head>
      <body className='bg-background-full text-text-primary antialiased'>
        <ToastProvider>
          <ShellGate>{children}</ShellGate>
        </ToastProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 5: Simplificar `/assistente`**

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

- [ ] **Step 6: Verificar visualmente**

```sh
npx tsc --noEmit
npm run build
```

Manual: `/` sem sessão mostra Login sem sidebar; com sessão mostra sidebar + carteira (ainda com header antigo do Painel — será removido na Task 8); `/conta` mostra sidebar; `/redefinir-senha` sem sidebar; bottom nav em viewport < 1024px.

- [ ] **Step 7: Commit**

```sh
git add components/ui/app-shell.tsx components/ui/shell-gate.tsx app/layout.tsx app/page.tsx app/assistente/page.tsx
git commit -m "feat: add app shell with sidebar and mobile navigation"
```

---

### Task 8: Carteira — estrutura, hero e filtros

**Files:**
- Modify: `components/Painel.tsx` (remover header/FABs, adicionar hero, SegmentedControl, Dialog de filtros, chips, skeleton, toast)
- Modify: `app/page.tsx` (sem mudanças extras)

- [ ] **Step 1: Ajustar imports e estados**

No topo de `Painel.tsx`:
```tsx
import { useShell } from '@/components/ui/app-shell';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money, Delta } from '@/components/ui/money';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { DataView, type Coluna } from '@/components/ui/data-view';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
```

Remover: `Bitcoin`, `LogOut`, `User`, `Sparkles`, `Plus` dos imports do lucide
(ícones da shell agora cobrem isso).

Adicionar estados e helpers:

```tsx
const { abrirChat } = useShell();
const { mostrar } = useToast();
const [carregando, setCarregando] = useState(() => !lerCache());
const [salvandoPrecos, setSalvandoPrecos] = useState(false);
const [ordemAberta, setOrdemAberta] = useState(false);
```

Em `carregar()`:

```tsx
const carregar = useCallback(async () => {
  try {
    const [l, c] = await Promise.all([buscarLancamentos(), buscarCotacoes()]);
    setLancs(l);
    setCots(c);
    guardarCache(l, c);
  } catch (e) {
    mostrar('Erro ao carregar: ' + (e as Error).message, 'erro');
  } finally {
    setCarregando(false);
  }
}, [mostrar]);
```

Adicionar listener do shell:

```tsx
useEffect(() => {
  const atualizar = () => { carregar(); };
  window.addEventListener('mywallet:atualizar-dados', atualizar);
  return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
}, [carregar]);
```

- [ ] **Step 2: Remover o header antigo e os FABs**

Apagar o bloco `div.mb-6` com logo/e-mail/Conta/Sair (linhas 260-274) e os
dois botões fixos do fim do arquivo (linhas 579-580). A navegação agora é do
`AppShell`.

Trocar o `<div className='mx-auto ...'>` raiz por `<div className='pb-4'>`.

- [ ] **Step 3: Inserir o PageHeader e o hero**

No início do JSX:

```tsx
<PageHeader
  titulo='Carteira'
  subtitulo='Sua posição consolidada por ativo e plataforma'
  acoes={
    <Button variant='secondary' size='small' leadingIcon={RefreshCw} onClick={buscarPrecos} disabled={salvandoPrecos}>
      {salvandoPrecos ? <><Spinner className='me-1.5' /> Atualizando</> : 'Atualizar preços'}
    </Button>
  }
/>

<TickerPrecos itens={ticker} />

<Surface className='mb-4 overflow-hidden p-5 lg:p-7'>
  <div className='grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center'>
    <div className='min-w-0'>
      <p className='text-body-2-medium text-text-tertiary'>Patrimônio em carteira</p>
      <p className='mt-1 text-[2rem] font-semibold leading-tight tracking-tight tabular-nums text-text-primary lg:text-[2.5rem]'>
        {brl(atual)}
      </p>
      <div className='mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-2-regular'>
        <Delta valor={pctTotal} className='text-body-2-semibold' />
        <Money valor={naoReal} tom='auto' className='text-body-2-semibold' />
        <span className='text-text-tertiary'>não realizado</span>
      </div>
    </div>
    <div className='grid grid-cols-2 gap-4 border-t border-separator-border pt-4 lg:border-s lg:border-t-0 lg:ps-6 lg:pt-0'>
      <Stat rotulo='Investido' valor={<span className='tabular-nums'>{brl(investido)}</span>} />
      <Stat rotulo='Lucro realizado' valor={<Money valor={realizado} />} />
    </div>
  </div>
</Surface>

{semCot > 0 && (
  <p className='mb-3 text-body-2-regular text-text-tertiary'>
    {semCot} ativo(s) sem cotação. Use “Atualizar preços” ou registre a cotação na aba Posições.
  </p>
)}
```

- [ ] **Step 4: Substituir abas e toolbar**

```tsx
<div className='mb-3 flex flex-wrap items-center gap-2'>
  <SegmentedControl
    rotulo='Seção da carteira'
    valor={aba}
    onChange={setAba}
    opcoes={[
      { valor: 'lancamentos', rotulo: 'Lançamentos' },
      { valor: 'posicoes', rotulo: 'Posições' },
    ]}
  />

  <div className='ms-auto flex items-center gap-2'>
    <Button variant='secondary' size='small' leadingIcon={Filter} onClick={() => setFiltrosAbertos(true)}>
      Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
    </Button>
    <Button variant='secondary' size='small' leadingIcon={ordemAtual.dir === 'desc' ? ArrowDown : ArrowUp} onClick={inverterOrdem} aria-label='Inverter ordenação'>
      Ordem
    </Button>
  </div>
</div>

{nFiltros > 0 && (
  <div className='mb-3 flex flex-wrap gap-1.5'>
    {filtro.ativo && <Chip onLimpar={() => setFiltro((p) => ({ ...p, ativo: '' }))}>{filtro.ativo}</Chip>}
    {filtro.plataforma && <Chip onLimpar={() => setFiltro((p) => ({ ...p, plataforma: '' }))}>{filtro.plataforma}</Chip>}
    {filtro.de && <Chip onLimpar={() => setFiltro((p) => ({ ...p, de: '' }))}>de {fmtData(filtro.de)}</Chip>}
    {filtro.ate && <Chip onLimpar={() => setFiltro((p) => ({ ...p, ate: '' }))}>até {fmtData(filtro.ate)}</Chip>}
    <button type='button' onClick={() => setFiltro(FILTRO_VAZIO)} className='px-2 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'>
      Limpar tudo
    </button>
  </div>
)}
```

Adicionar no fim do arquivo (fora do componente):

```tsx
function Chip({ children, onLimpar }: { children: React.ReactNode; onLimpar: () => void }) {
  return (
    <span className='inline-flex items-center gap-1 rounded-full border border-border-button-default bg-background-secondary-default pe-1 ps-2.5 py-1 text-caption-1-medium text-text-secondary'>
      {children}
      <button type='button' onClick={onLimpar} aria-label='Remover filtro' className='grid size-4 place-items-center rounded-full hover:bg-background-tertiary-hover'>
        <X size={12} />
      </button>
    </span>
  );
}
```

Importar `X` de `lucide-react`.

- [ ] **Step 5: Substituir os filtros abertos por Dialog**

Apagar o bloco `{filtrosAbertos && (...)}` e inserir antes do rodapé:

```tsx
<Dialog aberto={filtrosAbertos} onFechar={() => setFiltrosAbertos(false)} titulo='Filtros e ordenação' className='max-w-lg'>
  <div className='mt-4 grid gap-3 sm:grid-cols-2'>
    <label className='text-body-2-medium text-text-primary'>
      Ativo
      <select className='mt-1 h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={filtro.ativo} onChange={(e) => setFiltro((p) => ({ ...p, ativo: e.target.value }))}>
        <option value=''>Todos</option>
        {ativos.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </label>
    <label className='text-body-2-medium text-text-primary'>
      Plataforma
      <select className='mt-1 h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={filtro.plataforma} onChange={(e) => setFiltro((p) => ({ ...p, plataforma: e.target.value }))}>
        <option value=''>Todas</option>
        {plataformas.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </label>
    <div>
      <span className='mb-1 block text-body-2-medium text-text-primary'>De</span>
      <CampoData value={filtro.de} onChange={(iso) => setFiltro((p) => ({ ...p, de: iso }))} />
    </div>
    <div>
      <span className='mb-1 block text-body-2-medium text-text-primary'>Até</span>
      <CampoData value={filtro.ate} onChange={(iso) => setFiltro((p) => ({ ...p, ate: iso }))} />
    </div>
    <label className='text-body-2-medium text-text-primary sm:col-span-2'>
      Ordenar por
      <select className='mt-1 h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring' value={ordemAtual.campo} onChange={(e) => mudarCampoOrdem(e.target.value)}>
        {opcoesOrdem.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </label>
  </div>
  <p className='mt-3 text-body-2-regular text-text-tertiary'>Ativo e plataforma valem para tudo. O período vale só para a lista de lançamentos.</p>
  <div className='mt-5 flex gap-2'>
    <Button variant='secondary' className='flex-1' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar</Button>
    <Button className='flex-1' onClick={() => setFiltrosAbertos(false)}>Aplicar</Button>
  </div>
</Dialog>
```

- [ ] **Step 6: Verificar e commitar (parcial — a tabela antiga continua funcionando)**

```sh
npx tsc --noEmit
npm run build
git add components/Painel.tsx
git commit -m "feat: add portfolio hero, chips and filter dialog"
```

---

### Task 9: Carteira — DataView, loading, exclusão e preços

**Files:**
- Modify: `components/Painel.tsx` (substituir as 4 listas, dialog de exclusão, `buscarPrecos`)

- [ ] **Step 1: Definir as colunas**

Dentro do componente, antes do `return`:

```tsx
const colunasLanc: Coluna<Lancamento>[] = [
  { chave: 'numero', titulo: '#', render: (l) => <span className='text-text-tertiary'>{l.numero ?? '-'}</span> },
  { chave: 'data', titulo: 'Data', render: (l) => fmtData(l.data) },
  {
    chave: 'ativo',
    titulo: 'Ativo',
    principal: true,
    render: (l) => (
      <div className='flex items-center gap-2.5'>
        <IconeCripto simbolo={l.simbolo} />
        <div className='min-w-0'>
          <p className='truncate text-body-medium text-text-primary'>{l.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>#{l.numero ?? '-'} · {l.simbolo} · {l.plataforma}</p>
        </div>
      </div>
    ),
  },
  {
    chave: 'tipo',
    titulo: 'Tipo',
    render: (l) => (
      <span className={`inline-flex rounded-full px-2 py-0.5 text-caption-1-semibold ${l.tipo === 'compra' ? 'bg-accent-50 text-accent-700' : l.tipo === 'ganho' ? 'bg-state-success-base text-state-success-text' : 'bg-background-tertiary-default text-text-secondary'}`}>
        {rotuloTipo(l.tipo)}
      </span>
    ),
  },
  { chave: 'plataforma', titulo: 'Plataforma', render: (l) => l.plataforma },
  { chave: 'quantidade', titulo: 'Quantidade', alinhamento: 'direita', render: (l) => fmtQtd(l.quantidade) },
  { chave: 'cotacao', titulo: 'Cotação', alinhamento: 'direita', render: (l) => brl(l.cotacao) },
  { chave: 'valor', titulo: 'Valor', alinhamento: 'direita', render: (l) => brl(l.valor) },
  {
    chave: 'resultado',
    titulo: 'Resultado',
    alinhamento: 'direita',
    render: (l) => {
      const r = resultado.get(l.id) ?? null;
      return l.tipo === 'venda' && r != null ? <Money valor={r} /> : '-';
    },
  },
];

const colunasPos: Coluna<Posicao>[] = [
  {
    chave: 'ativo',
    titulo: 'Ativo',
    principal: true,
    render: (p) => (
      <div className='flex items-center gap-2.5'>
        <IconeCripto simbolo={p.simbolo} />
        <div className='min-w-0'>
          <p className='truncate text-body-medium text-text-primary'>{p.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>{p.simbolo} · {p.plataforma}</p>
        </div>
      </div>
    ),
  },
  { chave: 'plataforma', titulo: 'Plataforma', render: (p) => p.plataforma },
  { chave: 'saldo', titulo: 'Saldo', alinhamento: 'direita', render: (p) => fmtQtd(p.saldo) },
  { chave: 'medio', titulo: 'Preço médio', alinhamento: 'direita', render: (p) => brl(p.medio) },
  { chave: 'custo', titulo: 'Custo', alinhamento: 'direita', render: (p) => brl(p.custo) },
  { chave: 'cotacao', titulo: 'Cotação', alinhamento: 'direita', render: (p) => (p.cotacao != null ? brl(p.cotacao) : '-') },
  { chave: 'valorAtual', titulo: 'Valor atual', alinhamento: 'direita', render: (p) => brl(p.valorAtual) },
  { chave: 'lucro', titulo: 'Lucro / Prejuízo', alinhamento: 'direita', render: (p) => <Money valor={p.lucro} /> },
  { chave: 'pct', titulo: '%', alinhamento: 'direita', render: (p) => <Delta valor={p.pct} /> },
  { chave: 'realizado', titulo: 'Realizado', alinhamento: 'direita', render: (p) => <Money valor={p.realizado} /> },
];
```

- [ ] **Step 2: Substituir as quatro listas por DataView + estados**

Apagar os blocos de tabela/cards de lançamentos e posições (linhas 375-533) e usar:

```tsx
{carregando ? (
  <div className='space-y-3' aria-busy>
    <Skeleton className='h-16 w-full rounded-2xl' />
    <SkeletonLinhas linhas={5} />
  </div>
) : aba === 'lancamentos' ? (
  lista.length === 0 ? (
    <EmptyState
      icone={lancs.length === 0 ? Plus : Filter}
      titulo={lancs.length === 0 ? 'Nenhum lançamento ainda' : 'Nada com esses filtros'}
      descricao={lancs.length === 0 ? 'Registre sua primeira compra ou peça ajuda ao assistente.' : 'Ajuste ou limpe os filtros para ver seus lançamentos.'}
    >
      {lancs.length === 0 ? (
        <>
          <Button onClick={() => router.push('/nova')} leadingIcon={Plus}>Novo lançamento</Button>
          <Button variant='secondary' onClick={abrirChat}>Falar com o assistente</Button>
        </>
      ) : (
        <Button variant='secondary' onClick={() => setFiltro(FILTRO_VAZIO)}>Limpar filtros</Button>
      )}
    </EmptyState>
  ) : (
    <DataView
      itens={lista}
      colunas={colunasLanc}
      chave={(l) => l.id}
      acoes={(l) => (
        <>
          <Button variant='secondary' size='small' iconOnly leadingIcon={Pencil} title='Editar' aria-label='Editar' onClick={() => router.push('/editar/' + l.id)} />
          <Button variant='secondary' size='small' iconOnly leadingIcon={Trash2} title='Apagar' aria-label='Apagar' onClick={() => apagar(l)} />
        </>
      )}
    />
  )
) : abertas.length === 0 ? (
  <EmptyState
    icone={Filter}
    titulo={posicoes.some((p) => Math.abs(p.saldo) > EPS) ? 'Nada com esses filtros' : 'Você não tem saldo em nenhum ativo'}
    descricao={posicoes.some((p) => Math.abs(p.saldo) > EPS) ? 'Ajuste os filtros para ver suas posições.' : 'Registre uma compra para começar a acompanhar suas posições.'}
  >
    <Button onClick={() => router.push('/nova')} leadingIcon={Plus}>Novo lançamento</Button>
  </EmptyState>
) : (
  <DataView
    itens={abertas}
    colunas={colunasPos}
    chave={(p) => p.simbolo + '|' + p.plataforma}
    acoes={(p) => (
      <>
        <Button variant='secondary' size='small' leadingIcon={Banknote} onClick={() => irVender(p.simbolo, p.plataforma)}>Vender</Button>
        <Button variant='secondary' size='small' iconOnly leadingIcon={RefreshCw} title='Atualizar cotação' aria-label='Atualizar cotação' onClick={() => router.push('/cotacao/' + encodeURIComponent(p.simbolo))} />
      </>
    )}
  />
)}
```

Importar `Plus` de `lucide-react`.

- [ ] **Step 3: Preços em paralelo + toast**

Substituir `buscarPrecos` por:

```tsx
async function buscarPrecos() {
  const simbolos = [...new Set(posicoes.filter((p) => Math.abs(p.saldo) > EPS).map((p) => p.simbolo))];
  if (!simbolos.length) { mostrar('Nenhum ativo em carteira.', 'info'); return; }
  setSalvandoPrecos(true);
  try {
    const resolvidos = await Promise.all(
      simbolos.map(async (s) => ({
        simbolo: s,
        id: await resolverId({
          coingecko_id: cots.find((c) => c.simbolo === s)?.coingecko_id ?? lancs.find((l) => l.simbolo === s)?.coingecko_id ?? null,
          simbolo: s,
        }),
      })),
    );
    const ids = resolvidos.filter((r) => r.id).map((r) => r.id!);
    const idsUnicos = [...new Set(ids)];
    if (!idsUnicos.length) { mostrar('Não achei essas moedas na CoinGecko. Use o botão Cotação.', 'erro'); return; }

    const resp = await fetch(`/api/coingecko/prices?ids=${encodeURIComponent(idsUnicos.join(','))}`);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const precos = await resp.json();

    const { data: u } = await supabase.auth.getUser();
    const uid = u.user?.id;
    if (!uid) throw new Error('Sessão inválida');

    const linhas = resolvidos.flatMap(({ simbolo, id }) => {
      const p = id ? precos[id]?.brl : null;
      return p != null && p > 0
        ? [{ user_id: uid, simbolo, cotacao: p, data_cotacao: hoje(), coingecko_id: id! }]
        : [];
    });

    if (linhas.length) {
      const { error } = await supabase.from('cotacoes_atuais').upsert(linhas, { onConflict: 'user_id,simbolo' });
      if (error) throw new Error(error.message);
    }
    mostrar(linhas.length ? 'Preços atualizados.' : 'Nenhum preço encontrado.', linhas.length ? 'sucesso' : 'info');
    carregar();
  } catch (e) {
    mostrar('Falha ao buscar na CoinGecko: ' + (e as Error).message, 'erro');
  } finally {
    setSalvandoPrecos(false);
  }
}
```

Remover o estado `statusBusca` e qualquer render dele.

- [ ] **Step 4: Dialog de exclusão**

Substituir o bloco `{apagarAlvo && (...)}` por:

```tsx
<Dialog aberto={!!apagarAlvo} onFechar={cancelarApagar} titulo={`Apagar lançamento #${apagarAlvo?.numero ?? '-'}?`}>
  <p className='mt-2 text-body-2-regular text-text-tertiary'>
    {apagarAlvo ? `${rotuloTipo(apagarAlvo.tipo)} de ${apagarAlvo.simbolo} em ${fmtData(apagarAlvo.data)}. Digite sua senha para confirmar.` : ''}
  </p>
  <div className='mt-4'>
    <Input
      label='Sua senha'
      type='password'
      autoComplete='current-password'
      value={senhaApagar}
      onChange={setSenhaApagar}
      errorMessage={erroApagar || undefined}
      isInvalid={!!erroApagar}
      autoFocus
    />
  </div>
  <div className='mt-5 flex gap-2'>
    <Button variant='secondary' className='flex-1' onClick={cancelarApagar}>Cancelar</Button>
    <Button variant='danger' className='flex-1' onClick={confirmarApagar} disabled={apagando}>
      {apagando ? <><Spinner className='me-1.5' /> Apagando</> : 'Apagar'}
    </Button>
  </div>
</Dialog>
```

Importar `Input` de `@/components/base/input/input`. Na exclusão bem-sucedida, usar
`mostrar('Lançamento apagado.', 'sucesso')`.

- [ ] **Step 5: Rodapé de versão**

Reduzir para:

```tsx
<p className='py-7 text-center text-caption-1-regular text-text-tertiary'>
  v{process.env.NEXT_PUBLIC_APP_VERSION} · {process.env.NEXT_PUBLIC_COMMIT}
</p>
```

- [ ] **Step 6: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
```

Manual: trocar abas, filtrar por ativo/plataforma/período, ordenar, apagar com
senha, atualizar preços (ver toast e spinner).

```sh
git add components/Painel.tsx
git commit -m "refactor: rebuild portfolio with responsive data view"
```

---

### Task 10: Lançamento em página única

**Files:**
- Modify: `components/FormLancamento.tsx`
- Modify: `components/FormCotacao.tsx`

- [ ] **Step 1: Remover passos e o modo modal**

Em `FormLancamento.tsx`:

- Remover `PASSOS`, `passo`, `proximo`, o tipo `Props.modal` e os blocos `passo === 0/1/2`.
- Remover `modal` da assinatura e o wrapper condicional:
  usar `<div className='pb-4'>`.
- Remover o header local (`div.mb-6` com botão voltar) e usar:

```tsx
<PageHeader
  titulo={titulo}
  subtitulo={id ? 'Edite os valores e salve' : 'Compra, venda ou ganho em um só lugar'}
  voltar
  onVoltar={fechar}
/>
```

- Importar `PageHeader`, `Surface`, `Stat`, `Money`, `Delta`, `SegmentedControl`,
  `CampoSugestoes`, `Spinner`, `Skeleton`, `useToast`.

- [ ] **Step 2: Validação única**

Substituir `proximo()` por `validar(): string | null`:

```tsx
function validar(): string | null {
  if (!simboloU || !plataformaC) return tipo === 'venda' ? 'Escolha o ativo e a plataforma.' : 'Preencha a cripto e a plataforma.';
  if (tipo === 'venda' && !dadosProntos) return 'Aguarde, estou carregando seus saldos.';
  if (tipo === 'venda' && !id && !posSel) return 'Você não tem saldo desse ativo nessa plataforma.';
  if (!f.data) return 'Informe uma data válida (dd/mm/aaaa).';
  if (!calcFinal) return 'Preencha pelo menos 2: valor, quantidade ou cotação.';
  return null;
}
```

`salvar()` começa com:

```tsx
const erro = validar();
if (erro) { setAviso(erro); return; }
```

- [ ] **Step 3: Novo layout**

```tsx
<PageHeader titulo={titulo} subtitulo={...} voltar onVoltar={fechar} />

{erroCarga ? (
  <div role='alert' className='rounded-2xl bg-background-tertiary-error px-4 py-3 text-body-2-regular text-text-error-primary'>{erroCarga}</div>
) : !montado || !carregado ? (
  <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'>
    <div className='space-y-3'><Skeleton className='h-10 w-full' /><Skeleton className='h-36 w-full rounded-3xl' /></div>
    <Skeleton className='h-48 w-full rounded-3xl' />
  </div>
) : (
  <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'>
    <div className='space-y-4'>
      <Surface className='p-5'>
        {!id && (
          <SegmentedControl
            rotulo='Tipo de lançamento'
            valor={tipo}
            onChange={(t) => mudarTipo(t)}
            className='mb-5'
            opcoes={[
              { valor: 'compra', rotulo: 'Compra' },
              { valor: 'venda', rotulo: 'Venda' },
              { valor: 'ganho', rotulo: 'Ganho' },
            ]}
          />
        )}

        {/* ativo/plataforma */}
        {tipo !== 'venda' ? (
          <div className='grid gap-4 sm:grid-cols-2'>
            <CampoSugestoes label='Cripto (símbolo)' value={f.simbolo} onChange={(v) => setF((p) => ({ ...p, simbolo: v }))} sugestoes={existentes.ativos} placeholder='BTC' />
            <CampoSugestoes label='Plataforma' value={f.plataforma} onChange={(v) => setF((p) => ({ ...p, plataforma: v }))} sugestoes={existentes.plataformas} placeholder='Binance' />
          </div>
        ) : !id ? (
          /* seletor de posição conforme código atual */
          ...
        ) : (
          /* cartão do ativo editado conforme código atual */
          ...
        )}
      </Surface>

      <Surface className='p-5'>
        <h2 className='text-title-3-semibold text-text-primary'>Valores</h2>
        <div className='mt-4 grid gap-4 sm:grid-cols-2'>
          <div className='sm:col-span-2'>
            <span className='mb-1 block text-body-2-medium text-text-primary'>{tipo === 'ganho' ? 'Data do ganho' : `Data da ${tipo}`}</span>
            <CampoData value={f.data} onChange={(iso) => setF((p) => ({ ...p, data: iso }))} />
          </div>
          {campoNum('valor', tipo === 'compra' ? 'Valor investido (R$)' : tipo === 'venda' ? 'Valor recebido (R$)' : 'Valor de aquisição (R$)', '0,00')}
          {campoNum('quantidade', 'Quantidade', '0,00000000')}
          {campoNum('cotacao', tipo === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)', '0,00')}
        </div>

        {tipo === 'ganho' && (
          <Button variant='secondary' size='small' onClick={buscarCotacao} disabled={buscando || !simboloU} className='mt-3'>
            {buscando ? <><Spinner className='me-1.5' /> Buscando</> : 'Buscar cotação na data'}
          </Button>
        )}
        {tipo === 'venda' && (
          <Button variant='secondary' size='small' onClick={() => editarCampo('quantidade', paraCampo(saldoAtual))} className='mt-3'>
            Vender tudo ({fmtQtd(saldoAtual)})
          </Button>
        )}

        <p className='mt-4 rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
          Preencha 2 dos 3 campos: o terceiro é calculado na hora.
        </p>

        {aviso && <div role='alert' className='mt-4 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>}
      </Surface>
    </div>

    <Surface className='p-5 lg:sticky lg:top-6'>
      <h2 className='text-title-3-semibold text-text-primary'>Resumo</h2>
      <div className='mt-4 space-y-3'>
        <div className='flex items-center justify-between gap-3'>
          <span className='text-body-2-regular text-text-tertiary'>Ativo</span>
          <span className='text-body-2-medium text-text-primary'>{simboloU || '-'}</span>
        </div>
        <div className='flex items-center justify-between gap-3'>
          <span className='text-body-2-regular text-text-tertiary'>Plataforma</span>
          <span className='truncate text-body-2-medium text-text-primary'>{plataformaC || '-'}</span>
        </div>
        <div className='flex items-center justify-between gap-3'>
          <span className='text-body-2-regular text-text-tertiary'>Data</span>
          <span className='text-body-2-medium text-text-primary'>{fmtData(f.data)}</span>
        </div>
        <div className='border-t border-separator-border pt-3'>
          <Stat rotulo={tipo === 'compra' ? 'Valor investido' : tipo === 'venda' ? 'Valor recebido' : 'Valor de aquisição'} valor={<span className='tabular-nums'>{calcFinal ? brl(calcFinal.valor) : '-'}</span>} />
        </div>
        <div className='grid grid-cols-2 gap-3'>
          <Stat rotulo='Quantidade' valor={calcFinal ? fmtQtd(calcFinal.qtd) : '-'} />
          <Stat rotulo='Cotação' valor={calcFinal ? brl(calcFinal.cot) : '-'} />
        </div>
        {tipo === 'venda' && resultadoVenda != null && (
          <div className='flex items-center justify-between border-t border-separator-border pt-3'>
            <span className='text-body-2-regular text-text-tertiary'>Resultado estimado</span>
            <Money valor={resultadoVenda} className='text-body-medium' />
          </div>
        )}
      </div>

      <Button onClick={salvar} disabled={salvando} className='mt-5 w-full'>
        {salvando ? <><Spinner className='me-1.5' /> Salvando</> : id ? 'Salvar alterações' : tipo === 'compra' ? 'Salvar compra' : tipo === 'venda' ? 'Salvar venda' : 'Salvar ganho'}
      </Button>
      <Button variant='secondary' onClick={fechar} disabled={salvando} className='mt-2 w-full'>Cancelar</Button>
    </Surface>
  </div>
)}
```

No `salvar()`, ao concluir, chamar `mostrar('Lançamento salvo.', 'sucesso')` antes de
navegar/chamar `onSalvo`.

- [ ] **Step 4: Remover o header duplicado do FormCotacao**

Em `components/FormCotacao.tsx`, trocar o bloco de topo por:

```tsx
<PageHeader
  titulo='Atualizar cotação'
  subtitulo={`${nome} (${s})`}
  voltar
  onVoltar={() => router.push('/')}
/>
```

Trocar o wrapper por `<div className='mx-auto w-full max-w-[560px]'>`. Usar
`Surface` nos cards e `Spinner` no botão. Importar os novos componentes.

- [ ] **Step 5: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
```

Manual: compra preenchendo 2 de 3 campos; venda com "Vender tudo"; ganho com
"Buscar cotação na data"; edição de lançamento existente.

```sh
git add components/FormLancamento.tsx components/FormCotacao.tsx
git commit -m "refactor: unify entry form into a single page"
```

---

### Task 11: Conta e redefinir senha

**Files:**
- Modify: `app/conta/page.tsx`
- Modify: `app/redefinir-senha/page.tsx`

- [ ] **Step 1: Conta com PageHeader/Surface/Toast**

Substituir o header local por:

```tsx
<PageHeader titulo='Minha conta' subtitulo={email} voltar onVoltar={() => router.push('/')} />
```

Trocar o card por `<Surface className='p-6'>`. Trocar a mensagem de erro fixa por
`errorMessage`/`isInvalid` em cada `Input` quando fizer sentido, e usar:

```tsx
const { mostrar } = useToast();
// no sucesso:
mostrar('Senha alterada. Os outros aparelhos foram desconectados.', 'sucesso');
```

Remover o estado `ok` e o bloco dele. O botão usa `Spinner` quando `salvando`.

- [ ] **Step 2: Redefinir senha**

- Estado "verificando": retornar skeleton centralizado em vez de `null`.
- Card em `Surface`.
- Sucesso: `mostrar('Senha alterada!', 'sucesso')` e `router.push('/')` após 800ms.
- Botão com `Spinner`.

- [ ] **Step 3: Verificar e commitar**

```sh
npx tsc --noEmit
npm run build
git add app/conta/page.tsx app/redefinir-senha/page.tsx
git commit -m "refactor: align account screens with shared surfaces"
```

---

### Task 12: Limpeza final, documentação e verificação

**Files:**
- Modify: `app/globals.css`
- Modify: `styles/globals.css:1`
- Modify: `components/Login.tsx` (apenas ajuste de wrapper se necessário)
- Modify: `AGENTS.md`
- Delete: código morto apontado pelo `tsc`/busca

- [ ] **Step 1: Esvaziar o CSS legado**

Substituir todo o conteúdo de `app/globals.css` por:

```css
@keyframes ticker {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

.ticker-track {
  display: flex;
  width: max-content;
  animation: ticker 28s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .ticker-track { animation: none; }
}
```

Em `styles/globals.css`, trocar a primeira linha:

```css
@layer theme, base, components, utilities;
```

- [ ] **Step 2: Remover código morto**

```sh
grep -rn "className='card\|className='tabela\|className='overlay\|className='dialogo\|className='pagina\|chat-topo\|chat-msgs\|bolha\|fab" app components
```

Esperado: nenhum resultado. Remover imports não usados apontados por
`npx tsc --noEmit`. Garantir que `FormLancamento` não referencia mais `modal`,
`PASSOS` nem `passo`; que `Painel` não referencia mais `email`, `visao`,
`mudarVisao`, `classe`, `Pct`, `statusBusca` nem `localStorage.getItem('visao')`.

- [ ] **Step 3: Atualizar o `AGENTS.md`**

- Trocar a seção "Stack" para refletir Tailwind v4 + BoardUI (`styles/theme.css`,
  `styles/typography.css`, `components/base`).
- Atualizar a árvore de `components/` incluindo `components/ui/`.
- Atualizar "Convenções": tokens semânticos (sem classes legadas, sem cores
  literais), `cx()`, `DataView`, `Surface`, toasts no lugar de `alert()`.
- Atualizar rotas: lançamento agora em `/nova` (sem modal).
- Manter as regras de segurança, deploy e dados.

- [ ] **Step 4: Verificação completa**

```sh
npx tsc --noEmit
npm run build
```

Manual em desktop e mobile (360px): `/`, `/nova`, `/editar/[id]`, `/cotacao/BTC`,
`/assistente`, `/conta`, `/redefinir-senha`; tema claro/escuro; reduced motion;
login; compra; venda; ganho; exclusão; atualização de preços; confirmação no chat.

Esperado no build: rotas `○ /`, `○ /assistente`, `○ /conta`, `○ /nova`,
`ƒ /editar/[id]`, `ƒ /cotacao/[simbolo]`, `ƒ /redefinir-senha` e as APIs.

- [ ] **Step 5: Commit final**

```sh
git add -A
git commit -m "chore: remove legacy styles and update project docs"
```

---

## Self-review (executado)

- **Cobertura do spec:** shell/nav (Task 7), carteira e filtros (8–9), assistente
  (6 + 7), lançamento página única (10), conta/senha/exclusão (9 + 11),
  primitivas (1–5), feedback (1, 2), limpeza e docs (12).
- **Placeholders:** os blocos marcados com `...` são trechos já existentes no
  arquivo (seletor de posição e cartão de venda em edição); o executor deve
  movê-los, não reescrevê-los. Nenhum "TBD"/"implement later".
- **Consistência de tipos:** `Coluna<T>` (`chave`, `titulo`, `render`,
  `alinhamento`, `principal`) é usada igual nas Tasks 5 e 9; `useToast().mostrar`,
  `useShell().abrirChat`, `Dialog` (`aberto`, `onFechar`, `titulo`) e
  `SegmentedControl` (`valor`, `opcoes`, `onChange`, `rotulo`) mantêm a mesma
  assinatura em todas as chamadas.
