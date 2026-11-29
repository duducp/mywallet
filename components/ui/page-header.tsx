'use client';

import type { ReactNode } from 'react';
import { ArrowLeftLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { IconeBotao } from '@/components/ui/icone-botao';
import { PrivacidadeBotao } from '@/components/ui/privacidade-botao';

export function PageHeader({ titulo, subtitulo, voltar, onVoltar, voltarNoMobile = true, voltarNoDesktop = false, acoes, privacidade = true, className }: {
  titulo: string;
  subtitulo?: ReactNode;
  voltar?: boolean;
  onVoltar?: () => void;
  /** Telas que já estão na barra inferior não precisam da seta no mobile. */
  voltarNoMobile?: boolean;
  /** Telas acessíveis pela sidebar não precisam da seta no desktop. */
  voltarNoDesktop?: boolean;
  acoes?: ReactNode;
  // Use false em telas sem valores exibidos.
  privacidade?: boolean;
  className?: string;
}) {
  return (
    <>
      <header
        className={cx(
          'sticky top-0 z-30 -mx-4 mb-2 flex items-center justify-between gap-3 border-b border-separator-border bg-background-full/90 px-4 pb-3.5 pt-[max(calc(var(--spacing)*3),env(safe-area-inset-top))] backdrop-blur lg:items-start',
          !subtitulo && 'mb-5',
          'lg:static lg:mx-0 lg:mb-7 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none',
          className,
        )}
      >
        <div className='flex min-w-0 flex-1 items-center gap-2.5 lg:items-start'>
          {voltar ? (
            <IconeBotao icone={ArrowLeftLinear} rotulo='Voltar' onClick={onVoltar} className={cx(!voltarNoMobile && 'max-lg:hidden', voltarNoDesktop && 'lg:hidden')} />
          ) : null}
          <div className='min-w-0 flex-1'>
            <h1 className='truncate text-title-1-semibold text-text-primary'>{titulo}</h1>
            {subtitulo ? (
              <div className='mt-0.5 text-caption-1-regular leading-snug text-text-secondary sm:text-body-2-regular'>{subtitulo}</div>
            ) : null}
          </div>
        </div>
        <div className='flex shrink-0 items-center gap-1'>
          {privacidade ? <PrivacidadeBotao /> : null}
          {acoes}
        </div>
      </header>
    </>
  );
}
