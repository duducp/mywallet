import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

/** Chip de filtro que liga/desliga (aria-pressed), em grupos de opções. */
export function ToggleChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type='button'
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'touch-height inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        active
          ? 'bg-accent-600 text-text-white'
          : 'bg-background-tertiary-default text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
      )}
    >
      {children}
    </button>
  );
}
