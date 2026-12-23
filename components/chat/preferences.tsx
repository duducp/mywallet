'use client';

import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { readAssistantAutostart, saveAssistantAutostart } from '@/lib/assistant-autostart';

type MaskedValue = 'off' | 'on';

/** Preferências do assistente; a escolha fica neste aparelho. */
export function AssistantPreferences({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [startsAt, setInicio] = useState<MaskedValue>('off');

  useEffect(() => {
    if (isOpen) setInicio(readAssistantAutostart() ? 'on' : 'off');
  }, [isOpen]);

  function change(value: MaskedValue) {
    setInicio(value);
    saveAssistantAutostart(value === 'on');
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title='Assistente'>
      <div className='mt-4 border-t border-separator-border pt-4'>
        <p className='text-body-2-medium text-text-primary'>Abrir ao iniciar</p>
        <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Só neste aparelho.</p>
        <SegmentedControl
          className='mt-3'
          expand
          label='Abrir o assistente ao iniciar'
          value={startsAt}
          onChange={change}
          options={[
            { value: 'off', label: 'Não' },
            { value: 'on', label: 'Sim' },
          ]}
        />
      </div>
    </Dialog>
  );
}
