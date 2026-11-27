import type { ReactNode } from 'react';
import { RiArrowLeftLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { cx } from '@/utils/cx';

export function PageHeader({ titulo, subtitulo, voltar, onVoltar, acoes, className }: {
  titulo: string;
  subtitulo?: ReactNode;
  voltar?: boolean;
  onVoltar?: () => void;
  acoes?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cx('mb-5 flex flex-wrap items-start justify-between gap-3', className)}>
      <div className='flex min-w-0 items-start gap-2.5'>
        {voltar ? (
          <Button variant='secondary' size='small' iconOnly leadingIcon={RiArrowLeftLine} onClick={onVoltar} aria-label='Voltar' />
        ) : null}
        <div className='min-w-0'>
          <h1 className='truncate text-title-2-semibold text-text-primary'>{titulo}</h1>
          {subtitulo ? <div className='mt-0.5 text-body-2-regular text-text-tertiary'>{subtitulo}</div> : null}
        </div>
      </div>
      {acoes ? <div className='flex flex-wrap items-center gap-2'>{acoes}</div> : null}
    </header>
  );
}
