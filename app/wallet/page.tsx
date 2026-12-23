'use client';

import Wallet from '@/components/wallet/Wallet';
import { Skeleton, SkeletonRows } from '@/components/ui/skeleton';
import { useSession } from '@/lib/useSession';

export default function WalletPage() {
  const ready = useSession();

  if (!ready) {
    return (
      <div className='space-y-3' aria-busy>
        <Skeleton className='h-8 w-40' />
        <Skeleton className='h-16 w-full rounded-3xl' />
        <SkeletonRows rows={5} />
      </div>
    );
  }

  return <Wallet />;
}
