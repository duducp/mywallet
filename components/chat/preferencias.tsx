'use client';

import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { lerAssistenteInicio, salvarAssistenteInicio } from '@/lib/assistente-inicio';

type Valor = 'off' | 'on';

/**
 * Preferências do assistente. Hoje só a abertura automática ao acessar o app;
 * a escolha fica neste aparelho (como tema e densidade).
 */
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
    <Dialog aberto={aberto} onFechar={onFechar} titulo='Preferências do assistente'>
      <div className='mt-4 border-t border-separator-border pt-4'>
        <p className='text-body-2-medium text-text-primary'>Abrir o assistente ao iniciar</p>
        <p className='mt-1 text-caption-1-regular text-text-tertiary'>
          Ao acessar o app neste aparelho, o assistente já aparece. No desktop como
          drawer; no celular, em tela cheia.
        </p>

        <SegmentedControl
          className='mt-3'
          expandir
          rotulo='Abrir o assistente ao iniciar'
          valor={inicio}
          onChange={mudar}
          opcoes={[
            { valor: 'off', rotulo: 'Desligado' },
            { valor: 'on', rotulo: 'Ligado' },
          ]}
        />

        <p className='mt-2 text-caption-1-regular text-text-tertiary'>
          Vale só neste aparelho. Navegar entre as telas não reabre o assistente; ele
          aparece de novo na próxima vez que você acessar o app.
        </p>
      </div>
    </Dialog>
  );
}
