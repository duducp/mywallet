import { RefreshLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';

export function Spinner({ className }: { className?: string }) {
  return <RefreshLinear aria-hidden className={cx('size-4 shrink-0 animate-spin motion-reduce:animate-none', className)} />;
}
