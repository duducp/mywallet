'use client';

import type { ReactNode } from 'react';
import { ArrowLeftLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { IconeBotao } from '@/components/ui/icone-botao';
import { PrivacidadeBotao } from '@/components/ui/privacidade-botao';
import { useContas } from '@/lib/contas';
import { useShell } from '@/components/ui/shell-context';

export function PageHeader({ titulo, subtitulo, voltar, onVoltar, acoes, privacidade = true, atalhoContas = false, className }: {
  titulo: string;
  subtitulo?: ReactNode;
  voltar?: boolean;
  onVoltar?: () => void;
  acoes?: ReactNode;
  // Use false em telas sem valores exibidos.
  privacidade?: boolean;
  /** Mostra o avatar de troca de conta no mobile (só na home). */
  atalhoContas?: boolean;
  className?: string;
}) {
  const { contas, ativa } = useContas();
  const { abrirContas } = useShell();
  const email = contas.find((c) => c.uid === ativa)?.email ?? '';

  return (
    <>
      <header
        className={cx(
          'sticky top-0 z-30 -mx-4 mb-2 flex items-center justify-between gap-3 border-b border-separator-border bg-background-full/90 px-4 pb-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur lg:items-start',
          !subtitulo && 'mb-5',
          'lg:static lg:mx-0 lg:mb-7 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none',
          className,
        )}
      >
        <div className='flex min-w-0 flex-1 items-center gap-2.5 lg:items-start'>
          {voltar ? (
            <IconeBotao icone={ArrowLeftLinear} rotulo='Voltar' onClick={onVoltar} />
          ) : null}
          <div className='min-w-0 flex-1'>
            <h1 className='truncate text-title-3-semibold text-text-primary lg:text-title-2-semibold'>{titulo}</h1>
            {subtitulo ? (
              <div className='mt-1 hidden text-body-2-regular leading-snug text-text-secondary lg:block'>{subtitulo}</div>
            ) : null}
          </div>
        </div>
        <div className='flex shrink-0 items-center gap-1 sm:gap-2'>
          {privacidade ? <PrivacidadeBotao /> : null}
          {acoes}
          {atalhoContas && email ? (
            <button
              type='button'
              onClick={abrirContas}
              aria-label='Trocar de conta'
              title={email}
              className='grid size-8 place-items-center rounded-full bg-accent-50 text-caption-1-semibold text-accent-700 outline-none transition-colors hover:bg-accent-100 focus-visible:ring-2 focus-visible:ring-border-focus-ring dark:bg-accent-900/60 dark:text-accent-300 dark:hover:bg-accent-900 lg:hidden'
            >
              {(email[0] ?? '?').toUpperCase()}
            </button>
          ) : null}
        </div>
      </header>
      {subtitulo ? (
        <div className='mb-4 text-body-2-regular leading-snug text-text-secondary lg:hidden'>{subtitulo}</div>
      ) : null}
    </>
  );
}
