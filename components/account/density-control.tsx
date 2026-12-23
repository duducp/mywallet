'use client';

import { DENSITIES, useDensity } from '@/lib/density';
import { SegmentedControl } from '@/components/ui/segmented-control';

export function DensityControl({ className, expand = false }: { className?: string; expand?: boolean }) {
  const { density, define } = useDensity();
  const current = DENSITIES.find((d) => d.value === density) ?? DENSITIES[0];

  return (
    <div className={className}>
      <SegmentedControl
        label='Densidade do conteúdo em todo o site'
        value={density}
        onChange={define}
        expand={expand}
        options={DENSITIES.map((d) => ({ value: d.value, label: d.label }))}
      />
      <p className='mt-2 text-caption-1-regular text-text-tertiary'>{current.description}</p>
    </div>
  );
}
