import type { ComponentType, ReactNode } from 'react';
import { cx } from '@/utils/cx';

type Icone = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function EmptyState({ icone: Icone, titulo, descricao, children, className }: {
  icone: Icone;
  titulo: string;
  descricao?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col items-center rounded-3xl border border-dashed border-border-button-default bg-background-secondary-default px-6 py-12 text-center', className)}>
      <div className='mb-3 grid size-12 place-items-center rounded-2xl bg-background-tertiary-default text-text-tertiary'>
        <Icone className='size-5' aria-hidden />
      </div>
      <p className='text-body-medium text-text-primary'>{titulo}</p>
      {descricao ? <p className='mt-1 max-w-sm text-body-2-regular text-text-tertiary'>{descricao}</p> : null}
      {children ? <div className='mt-4 flex flex-wrap justify-center gap-2'>{children}</div> : null}
    </div>
  );
}
