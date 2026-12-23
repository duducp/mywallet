'use client';

import { FormAcesso } from '@/components/auth/FormAcesso';
import { Button } from '@/components/base/buttons/button';

/** Formulário de adicionar conta salva, usado no Dialog de contas e em /conta. */
export function FormAdicionarConta({ resetKey, bloqueado, ocupado, onOcupado, aoEntrar, onCancelar, comTitulo = false, rotuloCancelar = 'Cancelar' }: {
  resetKey: number;
  bloqueado: boolean;
  ocupado: boolean;
  onOcupado: (ocupado: boolean) => void;
  aoEntrar: () => void;
  onCancelar: () => void;
  comTitulo?: boolean;
  rotuloCancelar?: string;
}) {
  return (
    <>
      {comTitulo ? <p className='text-title-3-semibold text-text-primary'>Adicionar conta</p> : null}
      <p className='mt-1 text-body-2-regular text-text-secondary'>
        Entre com outra conta. A conta atual continua salva.
      </p>
      <div className='mt-4'>
        <FormAcesso
          modo='adicionar'
          resetKey={resetKey}
          bloqueado={bloqueado}
          onOcupado={onOcupado}
          aoEntrar={aoEntrar}
        />
      </div>
      <Button variant='ghost' className='mt-4 w-full' disabled={ocupado} onClick={onCancelar}>
        {rotuloCancelar}
      </Button>
    </>
  );
}
