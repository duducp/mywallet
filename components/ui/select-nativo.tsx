import type { SelectHTMLAttributes } from 'react';
import { cx } from '@/utils/cx';

/**
 * `<select>` nativo com o visual dos campos do BoardUI. Não há Select em
 * components/base; o nativo mantém o seletor do sistema no mobile.
 */
export function SelectNativo({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cx(
        'h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        className,
      )}
      {...props}
    />
  );
}
