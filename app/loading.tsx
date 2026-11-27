import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className='mx-auto w-full max-w-[1180px] px-4 py-5 lg:px-8 lg:py-9' aria-busy>
      <div className='space-y-3'>
        <Skeleton className='h-7 w-40' />
        <Skeleton className='h-4 w-56' />
      </div>
      <div className='mt-6 space-y-3'>
        <Skeleton className='h-10 w-full rounded-2xl' />
        <Skeleton className='h-40 w-full rounded-3xl' />
        <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className='h-20 w-full rounded-2xl' />)}
        </div>
        <Skeleton className='h-56 w-full rounded-3xl' />
      </div>
    </div>
  );
}
