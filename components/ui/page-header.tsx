'use client';

import type { ReactNode } from 'react';
import { ArrowLeftLinear, MagicStickLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { IconButton } from '@/components/ui/icon-button';
import { useShell } from '@/components/shell/shell-context';
import { PrivacyButton } from '@/components/ui/privacy-button';

export function PageHeader({ title, subtitle, back, onBack, backOnMobile = true, backOnDesktop = false, actions, privacy = true, assistant = true, className }: {
  title: string;
  subtitle?: ReactNode;
  back?: boolean;
  onBack?: () => void;
  /** Telas que já estão na barra inferior não precisam da seta no mobile. */
  backOnMobile?: boolean;
  /** Telas acessíveis pela sidebar não precisam da seta no desktop. */
  backOnDesktop?: boolean;
  actions?: ReactNode;
  // Use false em telas sem valores exibidos.
  privacy?: boolean;
  /** Atalho do assistente no mobile; formulários e o próprio chat não têm. */
  assistant?: boolean;
  className?: string;
}) {
  const { openChat } = useShell();
  return (
    <>
      <header
        className={cx(
          'sticky top-0 z-30 -mx-4 mb-2 flex items-center justify-between gap-3 border-b border-separator-border bg-background-full/90 px-4 pb-3.5 pt-[max(calc(var(--spacing)*3),env(safe-area-inset-top))] backdrop-blur lg:items-start',
          !subtitle && 'mb-5',
          'lg:static lg:mx-0 lg:mb-7 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none',
          className,
        )}
      >
        <div className='flex min-w-0 flex-1 items-center gap-2.5 lg:items-start'>
          {back ? (
            <IconButton icon={ArrowLeftLinear} label='Voltar' onClick={onBack} className={cx(!backOnMobile && 'max-lg:hidden', backOnDesktop && 'lg:hidden')} />
          ) : null}
          <div className='min-w-0 flex-1'>
            <h1 className='truncate text-title-1-semibold text-text-primary'>{title}</h1>
            {subtitle ? (
              <div className='mt-0.5 text-caption-1-regular leading-snug text-text-secondary sm:text-body-2-regular'>{subtitle}</div>
            ) : null}
          </div>
        </div>
        <div className='flex shrink-0 items-center gap-1'>
          {actions}
          {privacy ? <PrivacyButton /> : null}
          {assistant ? (
            <IconButton icon={MagicStickLinear} label='Abrir assistente' onClick={openChat} className='text-accent-600 dark:text-accent-400 lg:hidden' />
          ) : null}
        </div>
      </header>
    </>
  );
}
