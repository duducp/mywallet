'use client';

import Carteira from '@/components/carteira/Carteira';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { useSessao } from '@/lib/useSessao';

export default function CarteiraPage() {
  const pronto = useSessao();

  if (!pronto) {
    return (
      <div className='space-y-3' aria-busy>
        <Skeleton className='h-8 w-40' />
        <Skeleton className='h-16 w-full rounded-3xl' />
        <SkeletonLinhas linhas={5} />
      </div>
    );
  }

  return <Carteira />;
}
