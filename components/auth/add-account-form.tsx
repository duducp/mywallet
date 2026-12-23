'use client';

import { AccessForm } from '@/components/auth/AccessForm';
import { Button } from '@/components/base/buttons/button';

/** Formulário de adicionar conta salva, usado no Dialog de contas e em /conta. */
export function AddAccountForm({ resetKey, blocked, busy, onBusy, onSignedIn, onCancel, withTitle = false, cancelLabel = 'Cancelar' }: {
  resetKey: number;
  blocked: boolean;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onSignedIn: () => void;
  onCancel: () => void;
  withTitle?: boolean;
  cancelLabel?: string;
}) {
  return (
    <>
      {withTitle ? <p className='text-title-3-semibold text-text-primary'>Adicionar conta</p> : null}
      <p className='mt-1 text-body-2-regular text-text-secondary'>
        Entre com outra conta. A conta atual continua salva.
      </p>
      <div className='mt-4'>
        <AccessForm
          mode='adicionar'
          resetKey={resetKey}
          blocked={blocked}
          onBusy={onBusy}
          onSignedIn={onSignedIn}
        />
      </div>
      <Button variant='ghost' className='mt-4 w-full' disabled={busy} onClick={onCancel}>
        {cancelLabel}
      </Button>
    </>
  );
}
