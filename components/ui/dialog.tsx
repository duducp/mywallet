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
