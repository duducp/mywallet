'use client';

import { useState, type ButtonHTMLAttributes, type Ref } from 'react';
import {
  ActionBarPrimitive,
  AuiIf,
  BranchPickerPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
  type AssistantState,
} from '@assistant-ui/react';
import {
  ArrowDownLinear,
  CheckCircleLinear,
  CopyLinear,
  RefreshCircleLinear,
} from 'solar-icon-set';
import { RichText } from '@/components/ui/rich-text';
import { cx } from '@/utils/cx';
import { useActions } from '@/components/chat/actions';
import { Composer } from '@/components/chat/composer';
import { ErrorNotice } from '@/components/chat/chat-error';
import { BlockPart, StepPart } from '@/components/chat/ui-blocks';
import { UserAttachments, EnlargedReceipt, type PartLike } from '@/components/chat/attachments';
import type { Block } from '@/lib/chat-blocks';
import { fmtTime } from '@/lib/format';

const SUGGESTIONS = [
  'Como estou de lucro?',
  'Registrar compra de BTC',
  'Preço do ETH',
];

const empty = (s: AssistantState) =>
  s.thread.messages.length === 0 && (!s.thread.isLoading || s.threads.isLoading);

const isBlock = (p: PartLike) => p.type === 'data' && p.name === 'ui';

function MessagePart({
  part,
  running = false,
  rich = true,
}: {
  part: PartLike;
  running?: boolean;
  rich?: boolean;
}) {
  if (part.type === 'text') {
    if (!part.text) return null;
    return rich ? <RichText text={part.text} /> : <span className='whitespace-pre-wrap'>{part.text}</span>;
  }
  if (part.type === 'image') {
    return (
      <img
        src={part.image}
        alt='Comprovante enviado'
        className='mb-1.5 block max-h-[220px] max-w-full rounded-lg'
      />
    );
  }
  if (part.type === 'data') {
    if (part.name === 'etapa') {
      return running ? <StepPart text={part.data?.texto ?? 'Pensando…'} /> : null;
    }
    if (part.name === 'ui' && Array.isArray(part.data?.blocos)) {
      return <BlockPart blocks={part.data.blocos as Block[]} />;
    }
  }
  return null;
}

function ActionButton({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      type='button'
      aria-label={label}
      title={label}
      className='inline-flex items-center gap-1 rounded text-caption-1-regular text-text-tertiary transition hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
      {...props}
    >
      {children}
    </button>
  );
}

function ScrollToEnd() {
  return (
    <ThreadPrimitive.ScrollToBottom asChild>
      <button
        type='button'
        aria-label='Ir para o fim'
        title='Ir para o fim'
        className='sticky bottom-2 z-10 me-1 grid size-9 place-items-center self-end rounded-full border border-border-button-default bg-background-primary-default shadow-lg disabled:invisible'
      >
        <ArrowDownLinear size={16} aria-hidden />
      </button>
    </ThreadPrimitive.ScrollToBottom>
  );
}

function UserMessage() {
  const time = useAuiState((s) => s.message.createdAt);
  const lastItem = useAuiState((s) => s.message.isLast);
  const [enlarged, setAmpliada] = useState<string | null>(null);

  return (
    <MessagePrimitive.Root className='group flex max-w-[85%] flex-col items-end gap-1 self-end'>
      <UserAttachments onOpen={setAmpliada} />
      <AuiIf condition={(s) => s.message.content.some((p) => p.type === 'text')}>
        <div className='break-words whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent-600 px-3.5 py-2.5 text-body-regular text-text-white'>
          <MessagePrimitive.Parts>
            {({ part }) => {
              const p = part as unknown as PartLike;
              return p.type === 'image' ? null : <MessagePart part={p} rich={false} />;
            }}
          </MessagePrimitive.Parts>
        </div>
      </AuiIf>
      <time
        dateTime={time.toISOString()}
        className={cx(
          'flex justify-end text-caption-1-regular text-text-tertiary transition-opacity',
          !lastItem && 'opacity-0 group-hover:opacity-100 any-pointer-coarse:opacity-100',
        )}
      >
        {fmtTime(time)}
      </time>
      <EnlargedReceipt src={enlarged} onClose={() => setAmpliada(null)} />
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  const running = useAuiState((s) => s.message.status?.type === 'running');
  const cancelledRequest = useAuiState((s) => {
    const status = s.message.status;
    return status?.type === 'incomplete' && status.reason === 'cancelled';
  });
  const confirmed = useAuiState((s) => s.message.metadata.custom?.confirmacao === true);
  const time = useAuiState((s) => s.message.createdAt);
  const lastItem = useAuiState((s) => s.message.isLast);

  return (
    <MessagePrimitive.Root className='group flex max-w-[85%] flex-col gap-1 self-start'>
      <div className='w-fit break-words rounded-2xl rounded-bl-sm border border-border-button-default bg-background-secondary-default px-3.5 py-2.5 text-body-regular text-text-primary empty:hidden'>
        <MessagePrimitive.Parts>
          {({ part }) => {
            const p = part as unknown as PartLike;
            return isBlock(p) ? <></> : <MessagePart part={p} running={running} />;
          }}
        </MessagePrimitive.Parts>
        <ErrorNotice />
      </div>
      <MessagePrimitive.Parts>
        {({ part }) => {
          const p = part as unknown as PartLike;
          return isBlock(p) && Array.isArray(p.data?.blocos) ? (
            <BlockPart blocks={p.data.blocos as Block[]} />
          ) : null;
        }}
      </MessagePrimitive.Parts>
      <div
        className={cx(
          'flex items-center gap-2 text-caption-1-regular text-text-tertiary transition-opacity',
          !lastItem &&
            'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 any-pointer-coarse:pointer-events-auto any-pointer-coarse:opacity-100',
        )}
      >
        <time dateTime={time.toISOString()}>
          {fmtTime(time)}
        </time>
        <ActionBarPrimitive.Root
          hideWhenRunning
          className='flex items-center gap-2'
        >
          <ActionBarPrimitive.Copy asChild>
            <ActionButton label='Copiar resposta'>
              <AuiIf condition={(s) => s.message.isCopied}>
                <CheckCircleLinear size={13} aria-hidden /> Copiado
              </AuiIf>
              <AuiIf condition={(s) => !s.message.isCopied}>
                <CopyLinear size={13} aria-hidden /> Copiar
              </AuiIf>
            </ActionButton>
          </ActionBarPrimitive.Copy>
          {!confirmed && (
            <ActionBarPrimitive.Reload asChild>
              <ActionButton label='Regenerar resposta'>
                <RefreshCircleLinear size={13} aria-hidden /> Regenerar
              </ActionButton>
            </ActionBarPrimitive.Reload>
          )}
        </ActionBarPrimitive.Root>
        {cancelledRequest ? <span>interrompido</span> : null}
        <BranchPickerPrimitive.Root hideWhenSingleBranch className='flex items-center gap-1'>
          <BranchPickerPrimitive.Previous asChild>
            <button
              type='button'
              aria-label='Versão anterior'
              title='Versão anterior'
              className='rounded text-text-tertiary hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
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
              title='Próxima versão'
              className='rounded text-text-tertiary hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
            >
              ›
            </button>
          </BranchPickerPrimitive.Next>
        </BranchPickerPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

function Message() {
  const role = useAuiState((s) => s.message.role);
  const editing = useAuiState((s) => s.message.composer.isEditing);

  if (editing) {
    return (
      <ComposerPrimitive.Root className='flex flex-col gap-2 rounded-2xl border border-border-button-default p-2'>
        <ComposerPrimitive.Input
          className='min-h-10 w-full resize-none bg-transparent text-body-regular text-text-primary outline-none'
          minRows={2}
        />
        <div className='flex justify-end gap-2'>
          <ComposerPrimitive.Cancel asChild>
            <button type='button' className='text-body-2-medium text-text-tertiary'>
              Cancelar
            </button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <button type='button' className='text-body-2-medium text-accent-600'>
              Salvar
            </button>
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    );
  }

  if (role === 'user') return <UserMessage />;
  return <AssistantMessage />;
}

function Pill({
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

function EmptyThread() {
  const { sendSuggestion } = useActions();

  return (
    <div className='flex flex-1 flex-col items-center justify-center gap-2 px-6 py-8 text-center'>
      <h2 className='text-title-2-semibold text-text-primary'>Como posso ajudar?</h2>
      <p className='max-w-[260px] text-body-2-regular text-text-tertiary'>
        Registre um lançamento, envie um comprovante ou pergunte sobre sua carteira.
      </p>
      <div className='mt-4 flex max-w-[320px] flex-wrap justify-center gap-2'>
        {SUGGESTIONS.map((s) => (
          <Pill key={s} onClick={() => sendSuggestion(s)}>
            {s}
          </Pill>
        ))}
        <ComposerPrimitive.AddAttachment asChild>
          <Pill>Enviar comprovante</Pill>
        </ComposerPrimitive.AddAttachment>
      </div>
    </div>
  );
}

export function Thread() {
  const running = useAuiState((s) => s.thread.isRunning);

  return (
    <ThreadPrimitive.Root className='flex h-full min-h-0 flex-col'>
      <ThreadPrimitive.Viewport
        turnAnchor='top'
        autoScroll
        role='log'
        aria-live='polite'
        aria-relevant='additions'
        aria-busy={running}
        aria-label='Conversa com o assistente'
        className='relative flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4'
      >
        <AuiIf condition={empty}>
          <EmptyThread />
        </AuiIf>
        <ThreadPrimitive.Messages>{() => <Message />}</ThreadPrimitive.Messages>
        <AuiIf condition={(s) => s.thread.messages.length > 0}>
          <ScrollToEnd />
        </AuiIf>
      </ThreadPrimitive.Viewport>
      <Composer />
    </ThreadPrimitive.Root>
  );
}
