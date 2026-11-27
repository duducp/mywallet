'use client';

import {
  AuiIf,
  AttachmentPrimitive,
  ComposerPrimitive,
  useAuiState,
} from '@assistant-ui/react';
import { useEffect, useState, type ComponentType, type Ref } from 'react';
import {
  CloseCircleLinear,
  GalleryLinear,
  MicrophoneLinear,
  PlainLinear,
  StopCircleLinear,
} from 'solar-icon-set';
import { cx } from '@/utils/cx';

type Icone = ComponentType<{
  size?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

// Botão de ícone com encaminhamento de props/ref para funcionar como filho de
// um primitive com `asChild`. `IconeBotao` não encaminha ref nem props.
function BotaoIcone({
  icone: Icone,
  rotulo,
  className,
  ref,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icone: Icone;
  rotulo: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type='button'
      aria-label={rotulo}
      title={rotulo}
      className={cx(
        'grid size-10 shrink-0 place-items-center rounded-full text-text-secondary transition-[background-color,color,transform] duration-150 outline-none hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95 active:bg-background-tertiary-default disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <Icone size={20} aria-hidden />
    </button>
  );
}

function AnexoComposer() {
  const anexo = useAuiState((s) => s.attachment);
  const [url, setUrl] = useState<string | null>(null);
  const falhou = anexo.status.type === 'incomplete';
  const motivo = anexo.status.type === 'incomplete'
    ? anexo.status.message ?? 'Não consegui preparar essa imagem.'
    : undefined;

  useEffect(() => {
    if (!anexo.file) {
      setUrl(null);
      return;
    }
    const objeto = URL.createObjectURL(anexo.file);
    setUrl(objeto);
    return () => URL.revokeObjectURL(objeto);
  }, [anexo.file]);

  return (
    <AttachmentPrimitive.Root className='relative'>
      <div
        className={cx(
          'grid size-11 place-items-center overflow-hidden rounded-lg border',
          falhou ? 'border-border-error-default' : 'border-border-button-default',
        )}
        title={motivo}
        aria-label={motivo}
        role='group'
      >
        {url ? (
          <img src={url} alt='Prévia do comprovante anexado' className='size-full object-cover' />
        ) : (
          <span className='block w-full truncate px-1 text-center text-caption-1-regular text-text-tertiary'>{anexo.name}</span>
        )}
      </div>
      <AttachmentPrimitive.Remove asChild>
        <button
          type='button'
          aria-label='Remover imagem'
          className='absolute -end-1 -top-1 grid size-5 place-items-center rounded-full bg-background-primary-default text-text-secondary shadow outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          <CloseCircleLinear size={14} aria-hidden />
        </button>
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
}

function Anexos() {
  return (
    <div className='flex flex-wrap items-center gap-2 px-1 pt-1 empty:hidden'>
      <ComposerPrimitive.Attachments>
        {() => <AnexoComposer />}
      </ComposerPrimitive.Attachments>
    </div>
  );
}

export function Composer() {
  const ditando = useAuiState((s) => s.composer.dictation != null);
  const confirmando = useAuiState((s) => {
    for (let i = s.thread.messages.length - 1; i >= 0; i--) {
      const mensagem = s.thread.messages[i];
      if (mensagem.role !== 'user') continue;
      const custom = mensagem.metadata.custom as Record<string, unknown> | undefined;
      return Boolean(custom?.confirmacao) && s.thread.isRunning;
    }
    return false;
  });

  return (
    <ComposerPrimitive.Root className='flex flex-col border-t border-separator-border'>
      <ComposerPrimitive.AttachmentDropzone asChild>
        <div className='flex flex-col'>
          <Anexos />
          <div className='flex items-end gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'>
            <ComposerPrimitive.AddAttachment asChild>
              <BotaoIcone icone={GalleryLinear} rotulo='Anexar comprovante' />
            </ComposerPrimitive.AddAttachment>

            <ComposerPrimitive.Input
              className='max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-2lg bg-background-tertiary-default px-3 py-2 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent placeholder:text-text-tertiary focus-visible:ring-border-focus-ring'
              placeholder='Ex.: comprei 0,5 ETH na Binance por 6 mil'
              minRows={1}
              maxRows={5}
              aria-label='Mensagem para o assistente'
              enterKeyHint='send'
              cancelOnEscape={!confirmando}
            />

            <AuiIf condition={(s) => s.thread.capabilities.dictation}>
              <AuiIf condition={(s) => !ditando}>
                <ComposerPrimitive.Dictate asChild>
                  <BotaoIcone icone={MicrophoneLinear} rotulo='Falar' />
                </ComposerPrimitive.Dictate>
              </AuiIf>
              <AuiIf condition={(s) => ditando}>
                <ComposerPrimitive.StopDictation asChild>
                  <BotaoIcone
                    icone={StopCircleLinear}
                    rotulo='Parar ditado'
                    className='bg-background-tertiary-error text-text-error-primary'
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
                  className='grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-text-white shadow-sm transition outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95 disabled:pointer-events-none disabled:opacity-40'
                >
                  <PlainLinear size={20} aria-hidden />
                </button>
              </ComposerPrimitive.Send>
            </AuiIf>
            <AuiIf condition={(s) => s.composer.canCancel && !confirmando}>
              <ComposerPrimitive.Cancel asChild>
                <button
                  type='button'
                  aria-label='Parar resposta'
                  title='Parar'
                  className='grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-text-white shadow-sm transition outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95'
                >
                  <StopCircleLinear size={20} aria-hidden />
                </button>
              </ComposerPrimitive.Cancel>
            </AuiIf>
          </div>
        </div>
      </ComposerPrimitive.AttachmentDropzone>
    </ComposerPrimitive.Root>
  );
}
