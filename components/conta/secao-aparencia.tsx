'use client';

import { Surface } from '@/components/ui/surface';
import { TemaControl } from '@/components/conta/tema-control';
import { DensidadeControl } from '@/components/conta/densidade-control';

export function SecaoAparencia() {
  return (
    <Surface className='p-6'>
      <p className='text-body-medium text-text-primary'>Aparência</p>
      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Claro, escuro ou seguir o sistema.</p>
      <TemaControl className='mt-4' expandir />

      <div className='mt-5 border-t border-separator-border pt-5'>
        <p className='text-body-medium text-text-primary'>Densidade do conteúdo</p>
        <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
          Ajusta o espaçamento de todas as telas. A tipografia não muda.
        </p>
        <DensidadeControl className='mt-4' expandir />
      </div>
    </Surface>
  );
}
