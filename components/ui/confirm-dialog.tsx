'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { LoadingLabel } from '@/components/ui/spinner';

/**
 * Confirmação de uma ação (apagar, remover, sair): descrição, conteúdo
 * opcional (ex.: campo de senha) e Cancelar + ação. Enquanto a ação roda, o
 * diálogo não fecha e os botões ficam desabilitados.
 */
export function ConfirmDialog({
  isOpen, title, description, children, actionLabel, loadingLabel, variant = 'danger', loading, onConfirm, onClose,
}: {
  isOpen: boolean;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  actionLabel: string;
  /** Texto ao lado do Spinner (ex.: “Apagando”). */
  loadingLabel: string;
  variant?: 'danger' | 'primary';
  loading: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const close = () => { if (!loading) onClose(); };
  return (
    <Dialog isOpen={isOpen} onClose={close} title={title}>
      {description ? <p className='mt-2 text-body-2-regular text-text-tertiary'>{description}</p> : null}
      {children}
      <div className='mt-5 flex gap-2'>
        <Button variant='secondary' className='flex-1' onClick={close} disabled={loading}>Cancelar</Button>
        <Button variant={variant} className='flex-1' onClick={onConfirm} disabled={loading}>
          <LoadingLabel loading={loading} text={loadingLabel}>{actionLabel}</LoadingLabel>
        </Button>
      </div>
    </Dialog>
  );
}
