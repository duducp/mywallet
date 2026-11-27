import type { ComponentProps } from 'react';
import { cx } from '@/utils/cx';

export function Surface({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cx('rounded-3xl border border-border-button-default bg-background-secondary-default shadow-card', className)}
      {...props}
    />
  );
}
