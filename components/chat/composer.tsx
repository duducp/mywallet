'use client';

import {
  AuiIf,
  AttachmentPrimitive,
  ComposerPrimitive,
  useAuiState,
} from '@assistant-ui/react';
import { useEffect, useState, type ComponentType, type Ref } from 'react';
import {
  ArrowUpLinear,
  CloseCircleLinear,
  GalleryLinear,
  MicrophoneLinear,
  StopCircleLinear,
} from 'solar-icon-set';
import { cx } from '@/utils/cx';

type IconComponent = ComponentType<{
  size?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

// Botão de ícone com encaminhamento de props/ref para funcionar como filho de
// um primitive com `asChild`. `IconButton` não encaminha ref nem props.
function IconOnlyButton({
  icon: IconComponent,
  label,
  className,
  ref,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconComponent;
  label: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type='button'
      aria-label={label}
      title={label}
      className={cx(
        'grid size-10 shrink-0 place-items-center rounded-full text-text-secondary transition-[background-color,color,transform] duration-150 outline-none hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95 active:bg-background-tertiary-default disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <IconComponent size={20} aria-hidden />
    </button>
  );
}

function ComposerAttachment() {
  const attachment = useAuiState((s) => s.attachment);
  const [url, setUrl] = useState<string | null>(null);
  const failed = attachment.status.type === 'incomplete';
  const reason = attachment.status.type === 'incomplete'
    ? attachment.status.message ?? 'Não consegui preparar essa imagem.'
    : undefined;

  useEffect(() => {
    if (!attachment.file) {
      setUrl(null);
      return;
    }
    const object = URL.createObjectURL(attachment.file);
    setUrl(object);
    return () => URL.revokeObjectURL(object);
  }, [attachment.file]);

  return (
    <AttachmentPrimitive.Root className='relative'>
      <div
        className={cx(
          'grid size-11 place-items-center overflow-hidden rounded-lg border',
          failed ? 'border-border-error-default' : 'border-border-button-default',
        )}
        title={reason}
        aria-label={reason}
        role='group'
      >
        {url ? (
          <img src={url} alt='Prévia do comprovante anexado' className='size-full object-cover' />
        ) : (
          <span className='block w-full truncate px-1 text-center text-caption-1-regular text-text-tertiary'>{attachment.name}</span>
        )}
      </div>
      <AttachmentPrimitive.Remove asChild>
        <button
          type='button'
          aria-label='Remover imagem'
          title='Remover imagem'
          className='absolute -end-1 -top-1 grid size-5 place-items-center rounded-full bg-background-primary-default text-text-secondary shadow outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          <CloseCircleLinear size={14} aria-hidden />
        </button>
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
}

function Attachments() {
  return (
    <div className='grid w-fit grid-cols-2 gap-2 pb-2 empty:hidden'>
      <ComposerPrimitive.Attachments>
        {() => <ComposerAttachment />}
      </ComposerPrimitive.Attachments>
    </div>
  );
}

export function Composer() {
  const dictating = useAuiState((s) => s.composer.dictation != null);
  const confirming = useAuiState((s) => {
    for (let i = s.thread.messages.length - 1; i >= 0; i--) {
      const message = s.thread.messages[i];
      if (message.role !== 'user') continue;
      const custom = message.metadata.custom as Record<string, unknown> | undefined;
      return (Boolean(custom?.confirmacao)
        || (Array.isArray(custom?.confirmacoes) && custom.confirmacoes.length > 0))
        && s.thread.isRunning;
    }
    return false;
  });
  const attachments = useAuiState((s) => s.composer.attachments.length);

  return (
    <ComposerPrimitive.Root className='px-3 pb-[max(calc(var(--spacing)*3),env(safe-area-inset-bottom))]'>
      <ComposerPrimitive.AttachmentDropzone asChild>
        <div className='flex flex-col rounded-[20px] border border-border-button-default bg-background-tertiary-default p-3 transition-[box-shadow,border-color] focus-within:ring-2 focus-within:ring-border-focus-ring'>
          <Attachments />

          <ComposerPrimitive.Input
            className='max-h-32 min-h-10 w-full resize-none bg-transparent py-1 text-body-regular text-text-primary outline-none placeholder:text-text-tertiary'
            placeholder='Pergunte sobre sua carteira…'
            minRows={1}
            maxRows={6}
            aria-label='Mensagem para o assistente'
            enterKeyHint='send'
            cancelOnEscape={!confirming}
          />

          <div className='mt-1 flex items-center gap-2'>
            {attachments < 4 ? (
              <>
                <ComposerPrimitive.AddAttachment asChild>
                  <IconOnlyButton
                    icon={GalleryLinear}
                    label='Anexar comprovante (até 4)'
                    className='size-9'
                  />
                </ComposerPrimitive.AddAttachment>
                {attachments > 0 ? (
                  <span className='text-caption-1-regular text-text-tertiary'>{attachments}/4</span>
                ) : null}
              </>
            ) : (
              <>
                <IconOnlyButton
                  icon={GalleryLinear}
                  label='Limite de 4 imagens atingido'
                  className='size-9'
                  disabled
                />
                <span className='text-caption-1-regular text-text-tertiary'>4/4</span>
              </>
            )}
            <span className='sr-only' role='status' aria-live='polite'>
              {attachments > 0 ? `${attachments} de 4 imagens` : ''}
            </span>

            <span className='flex-1 text-caption-1-regular text-text-tertiary'>
              <span className='hidden pointer-coarse:hidden sm:inline'>Enter envia · Shift+Enter nova linha</span>
            </span>

            <AuiIf condition={(s) => s.thread.capabilities.dictation}>
              <AuiIf condition={(s) => !dictating}>
                <ComposerPrimitive.Dictate asChild>
                  <IconOnlyButton icon={MicrophoneLinear} label='Falar' className='size-9' />
                </ComposerPrimitive.Dictate>
              </AuiIf>
              <AuiIf condition={(s) => dictating}>
                <ComposerPrimitive.StopDictation asChild>
                  <IconOnlyButton
                    icon={StopCircleLinear}
                    label='Parar ditado'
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
                  className='grid size-9 shrink-0 place-items-center rounded-full bg-button-primary text-text-white shadow-sm transition outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95 disabled:pointer-events-none disabled:opacity-40'
                >
                  <ArrowUpLinear size={18} aria-hidden />
                </button>
              </ComposerPrimitive.Send>
            </AuiIf>
            <AuiIf condition={(s) => s.composer.canCancel && !confirming}>
              <ComposerPrimitive.Cancel asChild>
                <button
                  type='button'
                  aria-label='Parar resposta'
                  title='Parar'
                  className='grid size-9 shrink-0 place-items-center rounded-full bg-button-primary text-text-white shadow-sm transition outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95'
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
}
