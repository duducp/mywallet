import { cx } from '@/utils/cx';

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('block animate-pulse rounded-lg bg-background-tertiary-default motion-reduce:animate-none', className)}
    />
  );
}

export function SkeletonLinhas({ linhas = 4 }: { linhas?: number }) {
  return (
    <div role='status' className='flex flex-col gap-2'>
      <span className='sr-only'>Carregando</span>
      {Array.from({ length: linhas }).map((_, i) => (
        <Skeleton key={i} className='h-12 w-full' />
      ))}
    </div>
  );
}
