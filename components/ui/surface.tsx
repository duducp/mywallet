import type { ComponentProps } from 'react';
import { cx } from '@/utils/cx';

/** Visual de cartão (borda, fundo e sombra) para elementos que não são `div`. */
export const classeSurface = 'rounded-3xl border border-border-button-default bg-background-secondary-default shadow-card';

export function Surface({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx(classeSurface, className)} {...props} />;
}
