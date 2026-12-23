import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

export function Stat({ label, value, hint, className }: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('min-w-0', className)}>
      <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>{label}</p>
      <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'>{value}</p>
      {hint ? <p className='mt-0.5 text-body-2-regular text-text-tertiary'>{hint}</p> : null}
    </div>
  );
}
