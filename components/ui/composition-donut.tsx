'use client';

import { useMemo } from 'react';
import { cx } from '@/utils/cx';
import { useValues } from '@/lib/privacy';
import { compactThousands } from '@/lib/format';
import { MaskedValue } from '@/components/ui/masked-value';

export type DonutItem = { label: string; value: number };

const COLORS = [
  'var(--color-chart-1)',
  'var(--color-chart-2)',
  'var(--color-chart-3)',
  'var(--color-chart-4)',
  'var(--color-chart-5)',
];
const EXTRA_COLOR = 'var(--color-neutral-400)';
const MAX_SLICES = 6;
const R = 44;
const CIRC = 2 * Math.PI * R;
const SIDE = 120;
const THICKNESS = 13;

/**
 * Rosca de composição: quanto cada conta/ativo representa do total. Acima de
 * seis itens o resto entra em “Outros”. Valores respeitam o olho.
 */
export function CompositionDonut({ items, label, className }: {
  items: DonutItem[];
  label: string;
  className?: string;
}) {
  const v = useValues();

  const payloadData = useMemo(() => {
    const validOnes = items.filter((item) => Number.isFinite(item.value) && item.value > 0).sort((a, b) => b.value - a.value);
    if (validOnes.length > MAX_SLICES) {
      const top = validOnes.slice(0, MAX_SLICES - 1);
      const rest = validOnes.slice(MAX_SLICES - 1).reduce((soma, item) => soma + item.value, 0);
      if (rest > 0) top.push({ label: 'Outros', value: rest });
      return top;
    }
    return validOnes;
  }, [items]);

  const total = useMemo(() => payloadData.reduce((soma, item) => soma + item.value, 0), [payloadData]);
  if (payloadData.length < 2 || total <= 0) return null;

  const shortTotal = (() => {
    if (v.hidden) return v.brl(total);
    const short = compactThousands(total);
    return short ? `R$ ${short}` : v.brl(total);
  })();

  let accumulated = 0;
  const slices = payloadData.map((item, position) => {
    const size = (item.value / total) * CIRC;
    const slice = {
      ...item,
      color: item.label === 'Outros' ? EXTRA_COLOR : COLORS[position % COLORS.length],
      pct: (item.value / total) * 100,
      size,
      offset: accumulated,
    };
    accumulated += size;
    return slice;
  });

  return (
    <div className={cx('flex flex-col gap-4 sm:flex-row sm:items-center', className)}>
      <svg
        width={SIDE}
        height={SIDE}
        viewBox={`0 0 ${SIDE} ${SIDE}`}
        className='shrink-0 self-center'
        role='img'
        aria-label={label}
      >
        <circle cx={SIDE / 2} cy={SIDE / 2} r={R} fill='none' stroke='var(--color-background-tertiary-default)' strokeWidth={THICKNESS} />
        {slices.map((slice) => (
          <circle
            key={slice.label}
            cx={SIDE / 2}
            cy={SIDE / 2}
            r={R}
            fill='none'
            stroke={slice.color}
            strokeWidth={THICKNESS}
            strokeDasharray={`${Math.max(0, slice.size - 2)} ${CIRC}`}
            strokeDashoffset={-slice.offset}
            transform={`rotate(-90 ${SIDE / 2} ${SIDE / 2})`}
          >
            <title>{`${slice.label}: ${v.brl(slice.value)} (${slice.pct.toFixed(0)}%)`}</title>
          </circle>
        ))}
        <text x={SIDE / 2} y={SIDE / 2 - 4} textAnchor='middle' fontSize='8.5' className='fill-text-tertiary'>
          Total
        </text>
        <text x={SIDE / 2} y={SIDE / 2 + 8} textAnchor='middle' fontSize='10' fontWeight='600' className='fill-text-primary'>
          {shortTotal}
        </text>
      </svg>

      <ul className='grid min-w-0 flex-1 gap-x-6 gap-y-1.5 sm:max-w-[560px] sm:grid-cols-2'>
        {slices.map((slice) => (
          <li key={slice.label} className='flex min-w-0 items-center gap-2 text-caption-1-regular'>
            <span className='size-2.5 shrink-0 rounded-full' style={{ background: slice.color }} aria-hidden />
            <span className='min-w-0 flex-1 truncate text-text-secondary'>{slice.label}</span>
            <span className='shrink-0 tabular-nums text-text-tertiary'>
              <MaskedValue kind='brl' value={slice.value} /> · {slice.pct.toFixed(0).replace('.', ',')}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
