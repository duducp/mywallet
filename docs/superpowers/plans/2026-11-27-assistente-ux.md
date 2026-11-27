# Assistente: novo UX de conversa — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesenhar o estado vazio, o composer e as bolhas do assistente no estilo aprovado (centralizado, pílulas curtas, composer em card com atalhos), sem tocar em runtime, streaming, ferramentas ou limites.

**Architecture:** Três arquivos de UI (`components/chat/thread.tsx`, `components/chat/composer.tsx`, `components/Chat.tsx`) trocam classes e pequenos trechos de JSX. Os primitives do assistant-ui (`ComposerPrimitive.AddAttachment`, `MessagePrimitive`) já recebem o runtime pelo `ChatRuntimeProvider`, então o novo estado vazio pode disparar o seletor de arquivo sem mover lógica. Nenhum arquivo de `lib/` ou `app/api/` muda.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind v4 com tokens BoardUI, assistant-ui 0.15, solar-icon-set.

**Spec:** `docs/superpowers/specs/2026-11-27-assistente-ux-design.md`

**Observação sobre testes:** o projeto não tem suíte automatizada (ver `AGENTS.md`). A verificação de cada tarefa é `npx tsc --noEmit` + inspeção visual com `npm run dev`; a verificação final inclui `npm run build`. Não inventar framework de testes.

---

## File Structure

- `components/chat/composer.tsx` — card do composer: borda, fundo, input transparente, rodapé com anexo, dica e ações.
- `components/chat/thread.tsx` — estado vazio centralizado com pílulas; bolhas e metadados das mensagens.
- `components/Chat.tsx` — subtítulo do header (“Lançamentos e carteira”).

Nenhum arquivo novo. Nenhuma mudança em `components/chat/acoes.tsx`.

---

### Task 1: Composer em card único

**Files:**
- Modify: `components/chat/composer.tsx:113-190`

- [ ] **Step 1: Trocar o import do ícone de envio**

Em `components/chat/composer.tsx`, substituir o import de `solar-icon-set`:

```tsx
import {
  ArrowUpLinear,
  CloseCircleLinear,
  GalleryLinear,
  MicrophoneLinear,
  StopCircleLinear,
} from 'solar-icon-set';
```

(`PlainLinear` deixa de ser usado.)

- [ ] **Step 2: Reescrever o JSX de `Composer`**

Substituir todo o `return` de `Composer()` (linhas 125-190) por:

```tsx
  return (
    <ComposerPrimitive.Root className='px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'>
      <ComposerPrimitive.AttachmentDropzone asChild>
        <div className='flex flex-col rounded-[20px] border border-border-button-default bg-background-secondary-default p-3 transition-[box-shadow,border-color] focus-within:ring-2 focus-within:ring-border-focus-ring'>
          <Anexos />

          <ComposerPrimitive.Input
            className='max-h-32 min-h-10 w-full resize-none bg-transparent py-1 text-body-regular text-text-primary outline-none placeholder:text-text-tertiary'
            placeholder='Pergunte sobre sua carteira…'
            minRows={1}
            maxRows={6}
            aria-label='Mensagem para o assistente'
            enterKeyHint='send'
            cancelOnEscape={!confirmando}
          />

          <div className='mt-1 flex items-center gap-1'>
            <ComposerPrimitive.AddAttachment asChild>
              <BotaoIcone
                icone={GalleryLinear}
                rotulo='Anexar comprovante'
                className='size-9'
              />
            </ComposerPrimitive.AddAttachment>

            <span className='flex-1 text-caption-1-regular text-text-tertiary'>
              <span className='hidden sm:inline'>Enter envia · Shift+Enter nova linha</span>
            </span>

            <AuiIf condition={(s) => s.thread.capabilities.dictation}>
              <AuiIf condition={(s) => !ditando}>
                <ComposerPrimitive.Dictate asChild>
                  <BotaoIcone icone={MicrophoneLinear} rotulo='Falar' className='size-9' />
                </ComposerPrimitive.Dictate>
              </AuiIf>
              <AuiIf condition={(s) => ditando}>
                <ComposerPrimitive.StopDictation asChild>
                  <BotaoIcone
                    icone={StopCircleLinear}
                    rotulo='Parar ditado'
                    className='size-9 bg-background-tertiary-error text-text-error-primary'
                  />
                </ComposerPrimitive.StopDictation>
              </AuiIf>
            </AuiIf>

            <AuiIf condition={(s) => !s.composer.canCancel}>
              <ComposerPrimitive.Send asChild>
                <button
                  type='button'
                  aria-label='Enviar'
                  title='Enviar'
                  className='grid size-9 shrink-0 place-items-center rounded-full bg-accent-600 text-text-white shadow-sm transition outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95 disabled:pointer-events-none disabled:opacity-40'
                >
                  <ArrowUpLinear size={18} aria-hidden />
                </button>
              </ComposerPrimitive.Send>
            </AuiIf>
            <AuiIf condition={(s) => s.composer.canCancel && !confirmando}>
              <ComposerPrimitive.Cancel asChild>
                <button
                  type='button'
                  aria-label='Parar resposta'
                  title='Parar'
                  className='grid size-9 shrink-0 place-items-center rounded-full bg-accent-600 text-text-white shadow-sm transition outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95'
                >
                  <StopCircleLinear size={18} aria-hidden />
                </button>
              </ComposerPrimitive.Cancel>
            </AuiIf>
          </div>
        </div>
      </ComposerPrimitive.AttachmentDropzone>
    </ComposerPrimitive.Root>
  );
```

- [ ] **Step 3: Ajustar o espaçamento dos anexos**

Em `Anexos()`, trocar a classe do container:

```tsx
    <div className='flex flex-wrap items-center gap-2 pb-2 empty:hidden'>
```

- [ ] **Step 4: Checar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros. Se reclamar de `ArrowUpLinear`, rodar `ls node_modules/solar-icon-set/dist/icons | grep ArrowUpLinear` e confirmar que o ícone existe (existe).

- [ ] **Step 5: Conferir no navegador**

Run: `npm run dev`
Abrir `http://localhost:3000/assistente` e o painel flutuante da Carteira:
- o composer é um card com borda e fundo `background-secondary`;
- input sem fundo próprio; foco desenha anel no card inteiro;
- anexo, microfone e enviar (seta para cima) no rodapé;
- em viewport < 640px a dica de teclado some e os botões continuam alinhados à direita;
- anexar imagem, ditar, enviar e parar continuam funcionando.

- [ ] **Step 6: Commit**

```bash
git add components/chat/composer.tsx
git commit -m "feat: turn assistant composer into a card with shortcuts"
```

---

### Task 2: Estado vazio centralizado com pílulas

**Files:**
- Modify: `components/chat/thread.tsx:28-33` (constante) e `components/chat/thread.tsx:282-309` (`Vazio`)

- [ ] **Step 1: Encurtar as sugestões**

Substituir a constante `SUGESTOES` por:

```tsx
const SUGESTOES = [
  'Como estou de lucro?',
  'Registrar compra de BTC',
  'Preço do ETH',
];
```

- [ ] **Step 2: Reescrever `Vazio`**

Substituir a função `Vazio()` inteira por:

```tsx
function Pilula({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      type='button'
      className={cx(
        'min-h-11 rounded-full border border-border-button-default px-4 py-2.5 text-body-2-medium text-text-primary transition hover:bg-background-tertiary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:outline-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function Vazio() {
  const { enviarSugestao } = useAcoes();

  return (
    <div className='flex flex-1 flex-col items-center justify-center gap-2 px-6 py-8 text-center'>
      <h2 className='text-title-2-semibold text-text-primary'>Como posso ajudar?</h2>
      <p className='max-w-[260px] text-body-2-regular text-text-tertiary'>
        Registre um lançamento, envie um comprovante ou pergunte sobre sua carteira.
      </p>
      <div className='mt-4 flex max-w-[320px] flex-wrap justify-center gap-2'>
        {SUGESTOES.map((s) => (
          <Pilula key={s} onClick={() => enviarSugestao(s)}>
            {s}
          </Pilula>
        ))}
        <ComposerPrimitive.AddAttachment asChild>
          <Pilula>Enviar comprovante</Pilula>
        </ComposerPrimitive.AddAttachment>
      </div>
    </div>
  );
}
```

`Pilula` repassa props (`...props`) para o `<button>`: é o que permite o
`ComposerPrimitive.AddAttachment asChild` injetar o `onClick` de abrir o
seletor de arquivo. `className` é mesclado com `cx()` (não sobrescrito),
`ref` é declarado como em `BotaoAcao` e `min-h-11` garante 44px de área de
toque. Importar `cx` de `@/utils/cx`; `ButtonHTMLAttributes` e `Ref` já estão
importados no arquivo.

- [ ] **Step 3: Renderizar `RolarParaFim` só com mensagens**

No `Thread`, envolver o botão:

```tsx
        <AuiIf condition={(s) => s.thread.messages.length > 0}>
          <RolarParaFim />
        </AuiIf>
```

Sem isso o botão (invisível, mas presente) reserva ~46px e desloca o estado
vazio para cima.

- [ ] **Step 4: Checar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 5: Conferir no navegador**

Com `npm run dev` rodando, abrir o assistente sem histórico (aba anônima ou “Nova conversa”):
- saudação e subtítulo centralizados, sem bolha e sem imagem;
- quatro pílulas centralizadas; as três primeiras enviam a mensagem direto;
- “Enviar comprovante” abre o seletor de arquivo (não envia texto);
- contador de uso não aparece no estado vazio;
- em janela baixa o conteúdo rola em vez de cortar;
- ao enviar, o botão “ir para o fim” volta a existir quando há mensagens.

- [ ] **Step 6: Commit**

```bash
git add components/chat/thread.tsx
git commit -m "feat: center assistant empty state with suggestion pills"
```

---

### Task 3: Bolhas refinadas e metadados discretos

**Files:**
- Modify: `components/chat/thread.tsx:144-249`

- [ ] **Step 1: Importar `cx` e ler `isLast`**

No topo de `thread.tsx`, adicionar:

```tsx
import { cx } from '@/utils/cx';
```

Em `MensagemUsuario()`, adicionar:

```tsx
  const ultima = useAuiState((s) => s.message.isLast);
```

Em `MensagemAssistente()`, adicionar a mesma linha junto das outras leituras.

- [ ] **Step 2: Ajustar a mensagem do usuário**

Substituir o `<MessagePrimitive.Root>` e o `<time>` de `MensagemUsuario` por:

```tsx
    <MessagePrimitive.Root className='group flex max-w-[85%] flex-col items-end gap-1 self-end'>
      <AnexosUsuario />
      <AuiIf condition={(s) => s.message.content.some((p) => p.type === 'text')}>
        <div className='break-words whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent-600 px-3.5 py-2.5 text-body-regular text-text-white'>
          <MessagePrimitive.Parts>
            {({ part }) => <Parte part={part as unknown as ParteLike} rico={false} />}
          </MessagePrimitive.Parts>
        </div>
      </AuiIf>
      <time
        dateTime={hora.toISOString()}
        className={cx(
          'flex justify-end text-caption-1-regular text-text-tertiary transition-opacity',
          !ultima && 'opacity-0 group-hover:opacity-100 any-pointer-coarse:opacity-100',
        )}
      >
        {hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
      </time>
    </MessagePrimitive.Root>
```

- [ ] **Step 3: Ajustar a mensagem do assistente**

Em `MensagemAssistente`, trocar o `<MessagePrimitive.Root>` e a linha de metadados por:

```tsx
    <MessagePrimitive.Root className='group flex max-w-[85%] flex-col gap-1 self-start'>
      <div className='break-words rounded-2xl rounded-bl-sm border border-border-button-default bg-background-secondary-default px-3.5 py-2.5 text-body-regular text-text-primary empty:hidden'>
        <MessagePrimitive.Parts>
          {({ part }) => {
            const p = part as unknown as ParteLike;
            return eBloco(p) ? <></> : <Parte part={p} rodando={rodando} />;
          }}
        </MessagePrimitive.Parts>
        <Erro />
      </div>
      <MessagePrimitive.Parts>
        {({ part }) => {
          const p = part as unknown as ParteLike;
          return eBloco(p) && Array.isArray(p.data?.blocos) ? (
            <ParteBloco blocos={p.data.blocos as Bloco[]} />
          ) : null;
        }}
      </MessagePrimitive.Parts>
      <div
        className={cx(
          'flex items-center gap-2 text-caption-1-regular text-text-tertiary transition-opacity',
          !ultima && 'opacity-0 group-hover:opacity-100 focus-within:opacity-100 any-pointer-coarse:opacity-100',
        )}
      >
        <time dateTime={hora.toISOString()}>
          {hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </time>
        <ActionBarPrimitive.Root
          hideWhenRunning
          autohide='not-last'
          className='flex items-center gap-2'
        >
          <ActionBarPrimitive.Copy asChild>
            <BotaoAcao rotulo='Copiar resposta'>
              <AuiIf condition={(s) => s.message.isCopied}>
                <CheckCircleLinear size={13} aria-hidden /> Copiado
              </AuiIf>
              <AuiIf condition={(s) => !s.message.isCopied}>
                <CopyLinear size={13} aria-hidden /> Copiar
              </AuiIf>
            </BotaoAcao>
          </ActionBarPrimitive.Copy>
          {!confirmado && (
            <ActionBarPrimitive.Reload asChild>
              <BotaoAcao rotulo='Regenerar resposta'>
                <RefreshCircleLinear size={13} aria-hidden /> Regenerar
              </BotaoAcao>
            </ActionBarPrimitive.Reload>
          )}
        </ActionBarPrimitive.Root>
        {cancelada ? <span>interrompido</span> : null}
        <BranchPickerPrimitive.Root hideWhenSingleBranch className='flex items-center gap-1'>
          <BranchPickerPrimitive.Previous asChild>
            <button
              type='button'
              aria-label='Versão anterior'
              className='text-text-tertiary hover:text-text-primary'
            >
              ‹
            </button>
          </BranchPickerPrimitive.Previous>
          <span>
            <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
          </span>
          <BranchPickerPrimitive.Next asChild>
            <button
              type='button'
              aria-label='Próxima versão'
              className='text-text-tertiary hover:text-text-primary'
            >
              ›
            </button>
          </BranchPickerPrimitive.Next>
        </BranchPickerPrimitive.Root>
      </div>
```

Também em `BotaoAcao` (base) e nos dois botões do `BranchPicker`, adicionar
`rounded outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring`
para que o foco de teclado fique visível quando a linha de metadados é revelada.

- [ ] **Step 4: Checar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros. Se `s.message.isLast` não existir no tipo, confirmar em `node_modules/@assistant-ui/core/dist/store/scopes/message.d.ts` (existe) e que o import de `useAuiState` vem de `@assistant-ui/react`.

- [ ] **Step 5: Conferir no navegador**

Enviar duas mensagens e observar:
- bolha do assistente visível sobre o fundo do painel flutuante (não some no tema escuro);
- no último turno, horário/copiar/regenerar sempre visíveis;
- nos anteriores, só aparecem em hover ou foco de teclado;
- em tela touch (DevTools com emulação de toque), os metadados continuam visíveis;
- cards de lançamento e etapas continuam intactos.

- [ ] **Step 6: Commit**

```bash
git add components/chat/thread.tsx
git commit -m "feat: refine assistant bubbles and message metadata"
```

---

### Task 4: Header do assistente

**Files:**
- Modify: `components/Chat.tsx:1-68` (imports e `Topo`)
- Modify: `components/Chat.tsx:70-79` (hook do router)
- Modify: `components/Chat.tsx:149-160` (render do `Topo`)

- [ ] **Step 1: Ajustar imports**

Trocar o bloco de imports do topo por:

```tsx
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftLinear,
  CloseCircleLinear,
  MagicStickLinear,
  MaximizeLinear,
  PenNewSquareLinear,
} from 'solar-icon-set';
```

(`TrashBinMinimalisticLinear` deixa de ser usado.)

- [ ] **Step 2: Trocar o subtítulo e a assinatura de `Topo`**

Substituir a função `Topo` inteira (linhas 29-68) por:

```tsx
function Topo({
  pagina,
  onFechar,
  onExpandir,
}: {
  pagina: boolean;
  onFechar: () => void;
  onExpandir?: () => void;
}) {
  const { uso, novaConversa } = useAcoes();
  const rodando = useAuiState((s) => s.thread.isRunning);
  const temMensagens = useAuiState((s) => s.thread.messages.length > 0);
  const restanteHora = uso ? uso.hora.limite - uso.hora.usadas : null;

  return (
    <div className='flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-text-white'>
          <MagicStickLinear size={16} />
        </div>
        <div className='min-w-0'>
          <strong className='block text-body-medium text-text-primary'>Assistente</strong>
          <div
            className='truncate text-caption-1-regular text-text-tertiary'
            title={
              restanteHora != null && restanteHora <= 8
                ? `Restam ${restanteHora} mensagens nesta hora`
                : 'Lançamentos e carteira'
            }
          >
            {restanteHora != null && restanteHora <= 8
              ? `Restam ${restanteHora} nesta hora`
              : 'Lançamentos e carteira'}
          </div>
        </div>
      </div>
      <div className='flex shrink-0 items-center gap-1'>
        <PrivacidadeBotao />
        {temMensagens ? (
          <IconeBotao
            icone={PenNewSquareLinear}
            rotulo={rodando ? 'Nova conversa (indisponível durante a resposta)' : 'Nova conversa'}
            onClick={novaConversa}
            disabled={rodando}
          />
        ) : null}
        {onExpandir ? (
          <IconeBotao
            icone={MaximizeLinear}
            rotulo={rodando ? 'Expandir (indisponível durante a resposta)' : 'Expandir para a página do assistente'}
            onClick={onExpandir}
            disabled={rodando}
            className='hidden sm:grid'
          />
        ) : null}
        <IconeBotao
          icone={pagina ? ArrowLeftLinear : CloseCircleLinear}
          rotulo={pagina ? 'Voltar' : 'Fechar'}
          onClick={onFechar}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Criar a ação de expandir no componente `Chat`**

Logo depois das declarações de estado de `Chat` (`useState` de `uid` e `uso`),
adicionar:

```tsx
  const router = useRouter();

  const expandir = () => {
    onFechar();
    router.push('/assistente');
  };
```

E passar o handler no render:

```tsx
            <Topo
              pagina={pagina}
              onFechar={onFechar}
              onExpandir={pagina ? undefined : expandir}
            />
```

E prefetch da página enquanto o painel está montado (depois dos efeitos):

```tsx
  useEffect(() => {
    if (!pagina) router.prefetch('/assistente');
  }, [pagina, router]);
```

- [ ] **Step 4: Checar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 5: Conferir no navegador**

Com `npm run dev`:
- abrir o painel flutuante na Carteira, enviar uma mensagem e conferir o ícone de lápis em “Nova conversa” (o texto do `aria-label` continua o mesmo);
- o botão “Expandir” aparece entre ele e o fechar, só em `sm+`;
- clicar em expandir fecha o painel e abre `/assistente` com o histórico;
- na página `/assistente` não existe botão de expandir (só voltar);
- o olho de privacidade continua à esquerda e funcional;
- subtítulo “Lançamentos e carteira” e, com 8 mensagens restantes na hora, “Restam N mensagens nesta hora”.

- [ ] **Step 6: Commit**

```bash
git add components/Chat.tsx
git commit -m "feat: add expand action and new conversation icon to chat header"
```

---

### Task 5: Verificação final

**Files:** nenhum (só verificação)

- [ ] **Step 1: Build de produção**

Run: `npm run build`
Expected: build conclui sem erros e a lista de rotas inclui `/assistente`.

- [ ] **Step 2: Passe manual completo (temas claro e escuro)**

Com `npm run dev`, em `Conta → Aparência` alternar tema e repetir:

1. Estado vazio no painel flutuante (400px) e na página `/assistente`.
2. Enviar por cada pílula; “Enviar comprovante” abre o seletor.
3. Anexar imagem, ditar, enviar, parar resposta e cancelar.
4. Confirmar um lançamento e desfazê-lo pelo card do chat.
5. “Nova conversa” pelo ícone de lápis limpa a conversa.
6. “Expandir” fecha o painel, abre `/assistente` com o histórico e, ao voltar,
   a Carteira aparece sem o painel reaberto; durante a resposta o botão fica
   desabilitado.
7. Olho de privacidade no header continua alternando os valores.
8. Hover/focus nos metadados de uma mensagem antiga.
9. Mobile (DevTools 390×844, com teclado simulado): dica de teclado oculta, composer acima da safe area, estado vazio rolando se necessário.

Expected: nenhuma regressão funcional; contraste correto nos dois temas.

- [ ] **Step 3: Revisar o diff completo**

Run: `git diff main --stat && git log --oneline main..HEAD`
Expected: apenas `components/Chat.tsx`, `components/chat/composer.tsx`, `components/chat/thread.tsx` e os docs do spec/plano.

- [ ] **Step 4: Encerrar**

Sem commit. Reportar o resultado da verificação (incluindo qualquer item do Step 2 que não pôde ser testado) antes de abrir PR.
