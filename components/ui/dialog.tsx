'use client';

import type { ReactNode } from 'react';
import { Dialog as AriaDialog, Modal, ModalOverlay } from 'react-aria-components';
import { CloseCircleLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { IconeBotao } from '@/components/ui/icone-botao';
import { useVisualViewport } from '@/lib/visual-viewport';

export function Dialog({ aberto, onFechar, titulo, children, className, acaoCabecalho, permiteFechar = true }: {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  children: ReactNode;
  className?: string;
  /** Ação extra no cabeçalho, antes do botão de fechar. */
  acaoCabecalho?: ReactNode;
  permiteFechar?: boolean;
}) {
  const viewport = useVisualViewport();

  return (
    <ModalOverlay
      isOpen={aberto}
      isDismissable={permiteFechar}
      isKeyboardDismissDisabled={!permiteFechar}
      onOpenChange={(v) => { if (!v) onFechar(); }}
      style={viewport ? { top: viewport.offsetTop, height: viewport.height, bottom: 'auto' } : undefined}
      className='fixed inset-x-0 z-[70] flex items-end justify-center bg-background-overlay sm:items-center sm:p-4'
    >
      <Modal
        className={cx(
          'sheet-entrada relative max-h-[92%] w-full overflow-y-auto rounded-t-3xl border border-border-button-default bg-background-primary-default px-5 pb-[max(calc(var(--spacing)*6),env(safe-area-inset-bottom))] pt-2 shadow-xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:max-w-md sm:rounded-3xl sm:p-6',
          className,
        )}
      >
        <div aria-hidden className='mx-auto mb-3 h-1 w-10 rounded-full bg-background-tertiary-default sm:hidden' />
        <div className='absolute right-2 top-2 flex items-center gap-1'>
          {acaoCabecalho}
          {permiteFechar && (
            <IconeBotao icone={CloseCircleLinear} rotulo='Fechar' onClick={onFechar} />
          )}
        </div>
        <AriaDialog aria-label={titulo} className='outline-none'>
          <h2 className={cx('text-title-3-semibold text-text-primary', acaoCabecalho ? 'pe-24' : 'pe-10')}>{titulo}</h2>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
