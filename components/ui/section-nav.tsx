import { cx } from '@/utils/cx';

/** Container da navegação lateral de seções (Conta e Análises). */
export const sectionNavClass = '-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:sticky lg:top-8 lg:mx-0 lg:mb-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 lg:pb-0';

/** Item da navegação lateral de seções, ativo ou não. */
export function sectionNavItemClass(active: boolean) {
  return cx(
    'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-body-2-medium transition-colors',
    active
      ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
      : 'text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
  );
}
