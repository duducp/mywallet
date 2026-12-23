'use client';

import { MessagePrimitive, useAuiState, type Attachment } from '@assistant-ui/react';
import { cx } from '@/utils/cx';
import { Dialog } from '@/components/ui/dialog';

/** Parte de mensagem do assistant-ui, no formato que o chat lê. */
export type ParteLike = {
  type: string;
  text?: string;
  image?: string;
  name?: string;
  data?: { texto?: string; blocos?: unknown };
};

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

/** Imagens enviadas pelo usuário: das partes da mensagem ou dos anexos. */
export function AnexosUsuario({ onAbrir }: { onAbrir: (src: string) => void }) {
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

/** Comprovante ampliado num diálogo. */
export function ComprovanteAmpliado({ src, onFechar }: { src: string | null; onFechar: () => void }) {
  if (src === null) return null;
  return (
    <Dialog aberto onFechar={onFechar} titulo='Comprovante' className='sm:max-w-3xl'>
      <img src={src} alt='Comprovante enviado' className='mt-3 max-h-[70dvh] w-full object-contain' />
    </Dialog>
  );
}
