import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

/** Caixa de erro anunciada ao leitor de tela, no mesmo desenho em todo o app. */
export function ErrorAlert({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      role='alert'
      className={cx(
        'rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary',
        className,
      )}
    >
      {children}
    </div>
  );
}
