'use client';

import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { lerAssistenteInicio, salvarAssistenteInicio } from '@/lib/assistente-inicio';

type Valor = 'off' | 'on';

/** Preferências do assistente; a escolha fica neste aparelho. */
export function PreferenciasAssistente({
  aberto,
  onFechar,
}: {
  aberto: boolean;
  onFechar: () => void;
}) {
  const [inicio, setInicio] = useState<Valor>('off');

  useEffect(() => {
    if (aberto) setInicio(lerAssistenteInicio() ? 'on' : 'off');
  }, [aberto]);

  function mudar(valor: Valor) {
    setInicio(valor);
    salvarAssistenteInicio(valor === 'on');
  }

  return (
    <Dialog aberto={aberto} onFechar={onFechar} titulo='Assistente'>
      <div className='mt-4 border-t border-separator-border pt-4'>
        <p className='text-body-2-medium text-text-primary'>Abrir ao iniciar</p>
        <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Só neste aparelho.</p>
        <SegmentedControl
          className='mt-3'
          expandir
          rotulo='Abrir o assistente ao iniciar'
          valor={inicio}
          onChange={mudar}
          opcoes={[
            { valor: 'off', rotulo: 'Não' },
            { valor: 'on', rotulo: 'Sim' },
          ]}
        />
      </div>
    </Dialog>
  );
}
