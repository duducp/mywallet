'use client';

import type { ButtonHTMLAttributes, Ref } from 'react';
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
import { useAcoes } from '@/components/chat/acoes';
import { Composer } from '@/components/chat/composer';
import { Erro } from '@/components/chat/erro';
import { ParteBloco, ParteEtapa } from '@/components/chat/blocos-ui';
import type { Bloco } from '@/lib/chat-blocos';

const SUGESTOES = [
  'Comprei 0,01 BTC por R$ 3.000 na Binance hoje',
  'Vendi 0,005 BTC por R$ 1.800 na Binance ontem',
  'Ganhei 0,1 SOL de airdrop na Phantom hoje',
  'Como estou de lucro?',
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

function Parte({ part, rodando = false }: { part: ParteLike; rodando?: boolean }) {
  if (part.type === 'text') return <TextoRico texto={part.text ?? ''} />;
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
      className='inline-flex items-center gap-1 text-caption-1-regular text-text-tertiary transition hover:text-text-primary'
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
        className='absolute end-3 bottom-2 z-10 grid size-9 place-items-center rounded-full border border-border-button-default bg-background-primary-default shadow-lg disabled:invisible'
      >
        <ArrowDownLinear size={16} aria-hidden />
      </button>
    </ThreadPrimitive.ScrollToBottom>
  );
}

function AnexoImagem({ anexo }: { anexo: Attachment }) {
  const src = anexo.content?.find(
    (p): p is { type: 'image'; image: string } => p.type === 'image',
  )?.image;

  if (!src) return null;

  return (
    <img
      src={src}
      alt='Comprovante enviado'
      className='block max-h-[220px] max-w-full rounded-xl border border-border-button-default object-cover'
    />
  );
}

function AnexosUsuario() {
  return (
    <MessagePrimitive.Attachments>
      {({ attachment }) => <AnexoImagem anexo={attachment} />}
    </MessagePrimitive.Attachments>
  );
}

function MensagemUsuario() {
  return (
    <MessagePrimitive.Root className='flex w-full max-w-[85%] flex-col items-end gap-1 self-end'>
      <AnexosUsuario />
      <AuiIf condition={(s) => s.message.content.some((p) => p.type === 'text')}>
        <div className='w-full break-words whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent-600 px-3.5 py-2.5 text-body-regular text-text-white'>
          <MessagePrimitive.Parts>
            {({ part }) => <Parte part={part as unknown as ParteLike} />}
          </MessagePrimitive.Parts>
        </div>
      </AuiIf>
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

  return (
    <MessagePrimitive.Root className='flex w-full max-w-[85%] flex-col gap-1 self-start'>
      <div className='w-full break-words rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5 text-body-regular text-text-primary'>
        <MessagePrimitive.Parts>
          {({ part }) => (
            <Parte part={part as unknown as ParteLike} rodando={rodando} />
          )}
        </MessagePrimitive.Parts>
        <Erro />
      </div>
      <div className='flex items-center gap-2 text-caption-1-regular text-text-tertiary'>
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
          rows={2}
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

function Vazio() {
  const { uso, enviarSugestao } = useAcoes();

  return (
    <div className='flex flex-col gap-2.5'>
      <div className='max-w-[85%] self-start whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5 text-body-regular text-text-primary'>
        Oi! Me conta o que você comprou ou vendeu, ou envie a foto de um comprovante, e eu faço o lançamento. Se faltar alguma informação, eu pergunto.
      </div>
      <div className='flex flex-col items-start gap-2'>
        {SUGESTOES.map((s) => (
          <button
            key={s}
            type='button'
            className='h-auto justify-start whitespace-normal rounded-xl border border-border-button-default px-3 py-2 text-left text-body-2-regular text-text-primary transition hover:bg-background-tertiary-hover'
            onClick={() => enviarSugestao(s)}
          >
            {s}
          </button>
        ))}
      </div>
      {uso ? (
        <p className='ps-1 text-caption-1-regular text-text-tertiary'>
          Uso hoje: {uso.dia.usadas}/{uso.dia.limite} · nesta hora: {uso.hora.usadas}/{uso.hora.limite}
        </p>
      ) : null}
    </div>
  );
}

export function Thread() {
  return (
    <ThreadPrimitive.Root className='flex h-full min-h-0 flex-col'>
      <ThreadPrimitive.Viewport
        turnAnchor='top'
        className='relative flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4'
      >
        <AuiIf condition={vazio}>
          <Vazio />
        </AuiIf>
        <ThreadPrimitive.Messages>{() => <Mensagem />}</ThreadPrimitive.Messages>
        <RolarParaFim />
      </ThreadPrimitive.Viewport>
      <Composer />
    </ThreadPrimitive.Root>
  );
}
