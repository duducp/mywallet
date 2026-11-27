import type { ReactNode } from 'react';
import { ArrowLeftLinear } from 'solar-icon-set';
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
    <header
      className={cx(
        'sticky top-0 z-30 -mx-4 mb-4 flex items-start justify-between gap-3 border-b border-separator-border bg-background-full/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur',
        'lg:static lg:mx-0 lg:mb-5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none',
        className,
      )}
    >
      <div className='flex min-w-0 flex-1 items-start gap-2.5'>
        {voltar ? (
          <Button variant='secondary' size='small' iconOnly leadingIcon={ArrowLeftLinear} onClick={onVoltar} aria-label='Voltar' />
        ) : null}
        <div className='min-w-0'>
          <h1 className='truncate text-title-2-semibold text-text-primary'>{titulo}</h1>
          {subtitulo ? <div className='mt-0.5 text-body-2-regular leading-snug text-text-tertiary'>{subtitulo}</div> : null}
        </div>
      </div>
      {acoes ? <div className='flex shrink-0 flex-wrap items-center gap-2'>{acoes}</div> : null}
    </header>
  );
}
