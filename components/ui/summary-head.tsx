import type { ComponentType, ReactNode } from 'react';
import { CardHeader } from '@/components/ui/card-header';

/**
 * Topo dos resumos da Carteira: no celular título e valor dividem a linha,
 * para a lista logo abaixo aparecer sem rolar.
 */
export function SummaryHead({ icon, title, value }: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  value: ReactNode;
}) {
  return (
    <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 lg:block'>
      <CardHeader icon={icon} title={title} />
      <p className='text-title-2-semibold tabular-nums text-text-primary lg:mt-3 lg:text-title-1-semibold'>{value}</p>
    </div>
  );
}
