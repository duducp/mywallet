'use client';

import { useMemo } from 'react';
import { cx } from '@/utils/cx';
import type { PricePoint } from '@/lib/wallet-history';

/**
 * Minigráfico de tendência com o histórico real de 7 dias. É decorativo:
 * a variação em texto ao lado carrega a informação para leitores de tela.
 */
export function Sparkline({ points, positive, className }: {
  points: PricePoint[] | undefined;
  positive: boolean;
  className?: string;
}) {
  const width = 56;
  const height = 24;

  const path = useMemo(() => {
    if (!points || points.length < 2) return null;
    const values = points.map((p) => p[1]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const strip = max - min || 1;
    const stride = width / (points.length - 1);
    const coords = values.map((value, i) => ({
      x: i * stride,
      y: height - 2 - ((value - min) / strip) * (height - 4),
    }));
    const row = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    return {
      row,
      area: `${row} L${width},${height} L0,${height} Z`,
    };
  }, [points]);

  if (!path) return null;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cx(
        'shrink-0',
        positive ? 'text-state-success-text' : 'text-text-error-primary',
        className,
      )}
      aria-hidden
    >
      <path d={path.area} fill='currentColor' fillOpacity='0.12' />
      <path
        d={path.row}
        fill='none'
        stroke='currentColor'
        strokeWidth='1.5'
        strokeLinecap='round'
        strokeLinejoin='round'
        vectorEffect='non-scaling-stroke'
      />
    </svg>
  );
}
