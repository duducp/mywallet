'use client';

import type { ReactNode } from 'react';
import { Dialog as AriaDialog, Modal, ModalOverlay } from 'react-aria-components';
import { CloseCircleLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { IconButton } from '@/components/ui/icon-button';
import { useVisualViewport } from '@/lib/visual-viewport';

export function Dialog({ isOpen, onClose, title, children, className, headerAction, allowClose = true }: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
  /** Ação extra no cabeçalho, antes do botão de fechar. */
  headerAction?: ReactNode;
  allowClose?: boolean;
}) {
  const viewport = useVisualViewport();

  return (
    <ModalOverlay
      isOpen={isOpen}
      isDismissable={allowClose}
      isKeyboardDismissDisabled={!allowClose}
      onOpenChange={(v) => { if (!v) onClose(); }}
      style={viewport ? { top: viewport.offsetTop, height: viewport.height, bottom: 'auto' } : undefined}
      className='fixed inset-x-0 z-[70] flex items-end justify-center bg-background-overlay sm:items-center sm:p-4'
    >
      <Modal
        className={cx(
          'sheet-enter relative max-h-[92%] w-full overflow-y-auto rounded-t-3xl border border-border-button-default bg-background-primary-default px-5 pb-[max(calc(var(--spacing)*6),env(safe-area-inset-bottom))] pt-2 shadow-xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:max-w-md sm:rounded-3xl sm:p-6',
          className,
        )}
      >
        <div aria-hidden className='mx-auto mb-3 h-1 w-10 rounded-full bg-background-tertiary-default sm:hidden' />
        <div className='absolute right-2 top-2 flex items-center gap-1'>
          {headerAction}
          {allowClose && (
            <IconButton icon={CloseCircleLinear} label='Fechar' onClick={onClose} />
          )}
        </div>
        <AriaDialog aria-label={title} className='outline-none'>
          <h2 className={cx('text-title-3-semibold text-text-primary', headerAction ? 'pe-24' : 'pe-10')}>{title}</h2>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
