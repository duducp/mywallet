import type { ReactNode } from 'react';
import { ArrowLeftLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { IconeBotao } from '@/components/ui/icone-botao';
import { PrivacidadeBotao } from '@/components/ui/privacidade-botao';

export function PageHeader({ titulo, subtitulo, voltar, onVoltar, acoes, privacidade = true, className }: {
  titulo: string;
  subtitulo?: ReactNode;
  voltar?: boolean;
  onVoltar?: () => void;
  acoes?: ReactNode;
  // Use false em telas sem valores exibidos.
  privacidade?: boolean;
  className?: string;
}) {
  return (
    <header
      className={cx(
        'sticky top-0 z-30 -mx-4 mb-5 flex items-start justify-between gap-3 border-b border-separator-border bg-background-full/90 px-4 pb-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur',
        'lg:static lg:mx-0 lg:mb-7 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none',
        className,
      )}
    >
      <div className='flex min-w-0 flex-1 items-start gap-2.5'>
        {voltar ? (
          <IconeBotao icone={ArrowLeftLinear} rotulo='Voltar' onClick={onVoltar} />
        ) : null}
        <div className='min-w-0'>
          <h1 className='truncate text-title-2-semibold text-text-primary'>{titulo}</h1>
          {subtitulo ? <div className='mt-1 text-body-2-regular leading-snug text-text-secondary'>{subtitulo}</div> : null}
        </div>
      </div>
      <div className='flex shrink-0 flex-wrap items-center gap-2'>
        {privacidade ? <PrivacidadeBotao /> : null}
        {acoes}
      </div>
    </header>
  );
}
