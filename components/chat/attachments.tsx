'use client';

import { MessagePrimitive, useAuiState, type Attachment } from '@assistant-ui/react';
import { cx } from '@/utils/cx';
import { Dialog } from '@/components/ui/dialog';

/** Parte de mensagem do assistant-ui, no formato que o chat lê. */
export type PartLike = {
  type: string;
  text?: string;
  image?: string;
  name?: string;
  data?: { texto?: string; blocos?: unknown };
};

function ZoomableImage({
  src,
  onOpen,
  cover = false,
}: {
  src: string;
  onOpen: (src: string) => void;
  cover?: boolean;
}) {
  return (
    <button
      type='button'
      onClick={() => onOpen(src)}
      aria-label='Ampliar comprovante'
      title='Ampliar comprovante'
      className='block overflow-hidden rounded-xl border border-border-button-default outline-none transition focus-visible:ring-2 focus-visible:ring-border-focus-ring'
    >
      <img
        src={src}
        alt='Comprovante enviado'
        className={cx(
          'block max-h-[220px] w-full cursor-zoom-in',
          cover ? 'object-cover' : 'object-contain',
        )}
      />
    </button>
  );
}

function ImageAttachment({
  attachment,
  onOpen,
  cover = false,
}: {
  attachment: Attachment;
  onOpen: (src: string) => void;
  cover?: boolean;
}) {
  const src = attachment.content?.find(
    (p): p is { type: 'image'; image: string } => p.type === 'image',
  )?.image;

  if (!src) {
    return attachment.file ? (
      <span className='text-body-2-regular text-text-tertiary'>{attachment.name}</span>
    ) : null;
  }

  return <ZoomableImage src={src} onOpen={onOpen} cover={cover} />;
}

/** Imagens enviadas pelo usuário: das partes da mensagem ou dos anexos. */
export function UserAttachments({ onOpen }: { onOpen: (src: string) => void }) {
  const pictures = useAuiState((s) => s.message.content.reduce(
    (total, p) => total + (p.type === 'image' ? 1 : 0),
    0,
  ));
  const attachments = useAuiState((s) => (s.message.attachments ?? []).filter(
    (a) => a.content?.some((p) => p.type === 'image'),
  ).length);

  if (pictures === 0 && attachments === 0) return null;

  const grid = Math.max(pictures, attachments) > 1;

  return (
    <div className={cx('grid max-w-full gap-1.5', grid ? 'grid-cols-2' : 'grid-cols-1')}>
      {pictures > 0 ? (
        <MessagePrimitive.Parts>
          {({ part }) => {
            const p = part as unknown as PartLike;
            if (p.type !== 'image' || !p.image) return null;
            return <ZoomableImage src={p.image} onOpen={onOpen} cover={grid} />;
          }}
        </MessagePrimitive.Parts>
      ) : (
        <MessagePrimitive.Attachments>
          {({ attachment }) => (
            <ImageAttachment attachment={attachment} onOpen={onOpen} cover={grid} />
          )}
        </MessagePrimitive.Attachments>
      )}
    </div>
  );
}

/** Comprovante ampliado num diálogo. */
export function EnlargedReceipt({ src, onClose }: { src: string | null; onClose: () => void }) {
  if (src === null) return null;
  return (
    <Dialog isOpen onClose={onClose} title='Comprovante' className='sm:max-w-3xl'>
      <img src={src} alt='Comprovante enviado' className='mt-3 max-h-[70dvh] w-full object-contain' />
    </Dialog>
  );
}
