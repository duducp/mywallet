import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

export function Stat({ label, value, hint, className, compact = false }: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
  /** Valor menor no mobile, para três números caberem na mesma linha. */
  compact?: boolean;
}) {
  return (
    <div className={cx('min-w-0', className)}>
      <p className={cx('text-text-tertiary', compact ? 'text-caption-1-regular lg:text-caption-1-medium lg:uppercase lg:tracking-[0.06em]' : 'text-caption-1-medium uppercase tracking-[0.06em]')}>{label}</p>
      <p className={cx('mt-1 tabular-nums text-text-primary', compact ? 'text-body-2-semibold lg:text-title-3-semibold' : 'text-title-3-semibold')}>{value}</p>
      {hint ? <p className='mt-0.5 text-body-2-regular text-text-tertiary'>{hint}</p> : null}
    </div>
  );
}
