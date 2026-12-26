'use client';

import { useMemo } from 'react';
import { ChartSquareLinear } from 'solar-icon-set';
import type { Position } from '@/lib/wallet';
import { cx } from '@/utils/cx';
import { Surface } from '@/components/ui/surface';
import { EmptyState } from '@/components/ui/empty-state';
import { CompositionDonut } from '@/components/ui/composition-donut';

function compositionBy(positions: Position[], keyOf: (position: Position) => string) {
  const totals = new Map<string, number>();
  for (const position of positions) {
    const key = keyOf(position);
    totals.set(key, (totals.get(key) ?? 0) + (position.currentValue ?? 0));
  }
  return [...totals.entries()]
    .map(([label, value]) => ({ label, value }))
    .filter((item) => item.value > 0);
}

/** Como a carteira se divide por ativo e por plataforma. */
export function CryptoDistribution({ positions }: { positions: Position[] }) {
  const charts = useMemo(() => [
    { title: 'Por ativo', label: 'Distribuição da carteira por ativo', items: compositionBy(positions, (p) => p.symbol) },
    { title: 'Por plataforma', label: 'Distribuição da carteira por plataforma', items: compositionBy(positions, (p) => p.platform) },
  ].filter((chart) => chart.items.length >= 2), [positions]);

  if (!charts.length) {
    return (
      <EmptyState
        icon={ChartSquareLinear}
        title='Ainda não há o que comparar'
        description='A distribuição aparece quando você tem pelo menos dois ativos ou duas plataformas com cotação.'
      />
    );
  }

  return (
    <section aria-label='Distribuição' className={cx('grid gap-3', charts.length > 1 && 'lg:grid-cols-2')}>
      {charts.map((chart) => (
        <Surface key={chart.title} className='p-4'>
          <h2 className='mb-3 text-caption-1-semibold uppercase tracking-[0.08em] text-text-tertiary'>{chart.title}</h2>
          <CompositionDonut items={chart.items} label={chart.label} />
        </Surface>
      ))}
    </section>
  );
}
