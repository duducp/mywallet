'use client';

import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';

/** Confirma o descarte de um formulário com dados não salvos. */
export function ConfirmarDescarte({ aberto, titulo = 'Descartar lançamento?', onContinuar, onDescartar }: {
  aberto: boolean;
  titulo?: string;
  onContinuar: () => void;
  onDescartar: () => void;
}) {
  return (
    <Dialog aberto={aberto} onFechar={onContinuar} titulo={titulo}>
      <p className='mt-2 text-body-2-regular text-text-tertiary'>
        Os dados preenchidos ainda não foram salvos e serão perdidos.
      </p>
      <div className='mt-5 flex flex-col gap-2 sm:flex-row-reverse'>
        <Button variant='danger' className='flex-1' onClick={onDescartar}>Descartar</Button>
        <Button variant='secondary' className='flex-1' onClick={onContinuar}>Continuar editando</Button>
      </div>
    </Dialog>
  );
}
