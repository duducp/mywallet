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
  type Attachment,
} from '@assistant-ui/react';
import {
  ArrowDownLinear,
  CheckCircleLinear,
  CopyLinear,
  RefreshCircleLinear,
} from 'solar-icon-set';
import { TextoRico } from '@/components/ui/texto-rico';
import { Dialog } from '@/components/ui/dialog';
import { cx } from '@/utils/cx';
import { useAcoes } from '@/components/chat/acoes';
import { Composer } from '@/components/chat/composer';
import { Erro } from '@/components/chat/erro';
import { ParteBloco, ParteEtapa } from '@/components/chat/blocos-ui';
import type { Bloco } from '@/lib/chat-blocos';

const SUGESTOES = [
  'Como estou de lucro?',
  'Registrar compra de BTC',
  'Preço do ETH',
];

const vazio = (s: AssistantState) =>
  s.thread.messages.length === 0 && (!s.thread.isLoading || s.threads.isLoading);

type ParteLike = {
  type: string;
  text?: string;
  image?: string;
  name?: string;
  data?: { texto?: string; blocos?: unknown };
};

const eBloco = (p: ParteLike) => p.type === 'data' && p.name === 'ui';

function Parte({
  part,
  rodando = false,
  rico = true,
}: {
  part: ParteLike;
  rodando?: boolean;
  rico?: boolean;
}) {
  if (part.type === 'text') {
    if (!part.text) return null;
    return rico ? <TextoRico texto={part.text} /> : <span className='whitespace-pre-wrap'>{part.text}</span>;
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
      return rodando ? <ParteEtapa texto={part.data?.texto ?? 'Pensando…'} /> : null;
    }
    if (part.name === 'ui' && Array.isArray(part.data?.blocos)) {
      return <ParteBloco blocos={part.data.blocos as Bloco[]} />;
    }
  }
  return null;
}

function BotaoAcao({
  rotulo,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  rotulo: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      type='button'
      aria-label={rotulo}
      title={rotulo}
      className='inline-flex items-center gap-1 rounded text-caption-1-regular text-text-tertiary transition hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
      {...props}
    >
      {children}
    </button>
  );
}

function RolarParaFim() {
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

function ImagemAmpliavel({
  src,
  onAbrir,
  cobrir = false,
}: {
  src: string;
  onAbrir: (src: string) => void;
  cobrir?: boolean;
}) {
  return (
    <button
      type='button'
      onClick={() => onAbrir(src)}
      aria-label='Ampliar comprovante'
      title='Ampliar comprovante'
      className='block overflow-hidden rounded-xl border border-border-button-default outline-none transition focus-visible:ring-2 focus-visible:ring-border-focus-ring'
    >
      <img
        src={src}
        alt='Comprovante enviado'
        className={cx(
          'block max-h-[220px] w-full cursor-zoom-in',
          cobrir ? 'object-cover' : 'object-contain',
        )}
      />
    </button>
  );
}

function AnexoImagem({
  anexo,
  onAbrir,
  cobrir = false,
}: {
  anexo: Attachment;
  onAbrir: (src: string) => void;
  cobrir?: boolean;
}) {
  const src = anexo.content?.find(
    (p): p is { type: 'image'; image: string } => p.type === 'image',
  )?.image;

  if (!src) {
    return anexo.file ? (
      <span className='text-body-2-regular text-text-tertiary'>{anexo.name}</span>
    ) : null;
  }

  return <ImagemAmpliavel src={src} onAbrir={onAbrir} cobrir={cobrir} />;
}

function AnexosUsuario({ onAbrir }: { onAbrir: (src: string) => void }) {
  const imagens = useAuiState((s) => s.message.content.reduce(
    (total, p) => total + (p.type === 'image' ? 1 : 0),
    0,
  ));
  const anexos = useAuiState((s) => (s.message.attachments ?? []).filter(
    (a) => a.content?.some((p) => p.type === 'image'),
  ).length);

  if (imagens === 0 && anexos === 0) return null;

  const grade = Math.max(imagens, anexos) > 1;

  return (
    <div className={cx('grid max-w-full gap-1.5', grade ? 'grid-cols-2' : 'grid-cols-1')}>
      {imagens > 0 ? (
        <MessagePrimitive.Parts>
          {({ part }) => {
            const p = part as unknown as ParteLike;
            if (p.type !== 'image' || !p.image) return null;
            return <ImagemAmpliavel src={p.image} onAbrir={onAbrir} cobrir={grade} />;
          }}
        </MessagePrimitive.Parts>
      ) : (
        <MessagePrimitive.Attachments>
          {({ attachment }) => (
            <AnexoImagem anexo={attachment} onAbrir={onAbrir} cobrir={grade} />
          )}
        </MessagePrimitive.Attachments>
      )}
    </div>
  );
}

function MensagemUsuario() {
  const hora = useAuiState((s) => s.message.createdAt);
  const ultima = useAuiState((s) => s.message.isLast);
  const [ampliada, setAmpliada] = useState<string | null>(null);

  return (
    <MessagePrimitive.Root className='group flex max-w-[85%] flex-col items-end gap-1 self-end'>
      <AnexosUsuario onAbrir={setAmpliada} />
      <AuiIf condition={(s) => s.message.content.some((p) => p.type === 'text')}>
        <div className='break-words whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent-600 px-3.5 py-2.5 text-body-regular text-text-white'>
          <MessagePrimitive.Parts>
            {({ part }) => {
              const p = part as unknown as ParteLike;
              return p.type === 'image' ? null : <Parte part={p} rico={false} />;
            }}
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
      {ampliada !== null ? (
        <Dialog
          aberto
          onFechar={() => setAmpliada(null)}
          titulo='Comprovante'
          className='sm:max-w-3xl'
        >
          <img
            src={ampliada}
            alt='Comprovante enviado'
            className='mt-3 max-h-[70dvh] w-full object-contain'
          />
        </Dialog>
      ) : null}
    </MessagePrimitive.Root>
  );
}

function MensagemAssistente() {
  const rodando = useAuiState((s) => s.message.status?.type === 'running');
  const cancelada = useAuiState((s) => {
    const status = s.message.status;
    return status?.type === 'incomplete' && status.reason === 'cancelled';
  });
  const confirmado = useAuiState((s) => s.message.metadata.custom?.confirmacao === true);
  const hora = useAuiState((s) => s.message.createdAt);
  const ultima = useAuiState((s) => s.message.isLast);

  return (
    <MessagePrimitive.Root className='group flex max-w-[85%] flex-col gap-1 self-start'>
      <div className='w-fit break-words rounded-2xl rounded-bl-sm border border-border-button-default bg-background-secondary-default px-3.5 py-2.5 text-body-regular text-text-primary empty:hidden'>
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
          !ultima &&
            'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 any-pointer-coarse:pointer-events-auto any-pointer-coarse:opacity-100',
        )}
      >
        <time dateTime={hora.toISOString()}>
          {hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </time>
        <ActionBarPrimitive.Root
          hideWhenRunning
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

function Mensagem() {
  const role = useAuiState((s) => s.message.role);
  const editando = useAuiState((s) => s.message.composer.isEditing);

  if (editando) {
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

  if (role === 'user') return <MensagemUsuario />;
  return <MensagemAssistente />;
}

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

export function Thread() {
  const rodando = useAuiState((s) => s.thread.isRunning);

  return (
    <ThreadPrimitive.Root className='flex h-full min-h-0 flex-col'>
      <ThreadPrimitive.Viewport
        turnAnchor='top'
        autoScroll
        role='log'
        aria-live='polite'
        aria-relevant='additions'
        aria-busy={rodando}
        aria-label='Conversa com o assistente'
        className='relative flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4'
      >
        <AuiIf condition={vazio}>
          <Vazio />
        </AuiIf>
        <ThreadPrimitive.Messages>{() => <Mensagem />}</ThreadPrimitive.Messages>
        <AuiIf condition={(s) => s.thread.messages.length > 0}>
          <RolarParaFim />
        </AuiIf>
      </ThreadPrimitive.Viewport>
      <Composer />
    </ThreadPrimitive.Root>
  );
}
