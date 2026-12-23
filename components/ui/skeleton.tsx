import { cx } from '@/utils/cx';

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('block animate-pulse rounded-lg bg-background-tertiary-default motion-reduce:animate-none', className)}
    />
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div role='status' className='flex flex-col gap-2'>
      <span className='sr-only'>Carregando</span>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className='h-12 w-full' />
      ))}
    </div>
  );
}

/** Carregamento de uma tela de lista: bloco de resumo + linhas. */
export function ListSkeleton() {
  return (
    <div className='flex flex-col gap-3' aria-busy>
      <Skeleton className='h-16 w-full rounded-3xl' />
      <SkeletonRows rows={5} />
    </div>
  );
}
