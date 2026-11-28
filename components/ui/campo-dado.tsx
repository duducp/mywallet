import type { ReactNode } from 'react';

/** Par rótulo/valor das listas de detalhes (deve ir dentro de um `<dl>`). */
export function CampoDado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className='min-w-0'>
      <dt className='text-caption-1-regular text-text-tertiary'>{rotulo}</dt>
      <dd className='truncate text-body-2-medium text-text-primary'>{children}</dd>
    </div>
  );
}
