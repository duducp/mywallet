import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

const DIMENSIONS = {
  8: 'size-8 rounded-xl',
  9: 'size-9 rounded-xl',
  10: 'size-10 rounded-2xl',
} as const;

/** Ícone em quadrado accent, usado no cabeçalho de cartões e destaques. */
export function AccentIcon({ dimension = 8, children }: { dimension?: keyof typeof DIMENSIONS; children: ReactNode }) {
  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300',
        DIMENSIONS[dimension],
      )}
      aria-hidden
    >
      {children}
    </span>
  );
}
