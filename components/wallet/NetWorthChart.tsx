'use client';

import { useCallback, useEffect, useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { RefreshLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { useValues } from '@/lib/privacy';
import { shortDay, type NetWorthPoint } from '@/lib/wallet-history';
import { compactThousands } from '@/lib/format';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';

const GUTTER = 52;

// Eixo do gráfico: milhar sem casas para o rótulo caber no gutter.
const compact = (n: number) => compactThousands(n, 0) ?? n.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

// Catmull-Rom → cubic Bézier: mantém a linha suave sem perder os pontos reais.
function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return '';
  let d = `M${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }
  return d;
}

export function NetWorthChart({
  points,
  loading,
  failed,
  coverage,
  onReload,
  variation,
  height = 176,
}: {
  points: NetWorthPoint[];
  loading: boolean;
  failed: boolean;
  coverage: number;
  onReload: () => void;
  variation: { absolute: number; percentage: number | null } | null;
  height?: number;
}) {
  const v = useValues();
  const id = useId().replace(/:/g, '');
  const [width, setLargura] = useState(0);
  const [asset, setAtivo] = useState<number | null>(null);
  // Ref em estado: o elemento do gráfico só monta depois do carregamento.
  const [area, setArea] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!area) return;
    const measure = () => setLargura(Math.round(area.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [area]);

  const noData = !loading && (failed || points.length < 2 || coverage < 0.999);

  const drawing = useMemo(() => {
    if (width <= 0 || points.length < 2) return null;
    const gutter = v.hidden ? 0 : GUTTER;
    const plotWidth = Math.max(1, width - gutter - 6);
    const plotHeight = height - 10;

    const values = points.map((p) => p.value);
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (min === max) { min -= 1; max += 1; }
    const slack = (max - min) * 0.12;
    min -= slack;
    max += slack;

    const x = (i: number) => gutter + (i / (points.length - 1)) * plotWidth;
    const y = (value: number) => 5 + (1 - (value - min) / (max - min)) * plotHeight;

    const coords = points.map((p, i) => ({ x: x(i), y: y(p.value) }));
    const row = smoothPath(coords);
    const base = 5 + plotHeight;
    const area = `${row} L${coords[coords.length - 1].x.toFixed(2)},${base.toFixed(2)} L${coords[0].x.toFixed(2)},${base.toFixed(2)} Z`;

    return { gutter, plotWidth, coords, row, area, base, min, max, x, y };
  }, [width, points, v.hidden, height]);

  const onMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (!drawing || !area) return;
    const rect = area.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const startsAt = drawing.gutter;
    const end = drawing.gutter + drawing.plotWidth;
    if (px < startsAt || px > end) { setAtivo(null); return; }
    const position = Math.round(((px - startsAt) / drawing.plotWidth) * (points.length - 1));
    setAtivo(Math.max(0, Math.min(points.length - 1, position)));
  }, [drawing, points.length]);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (!points.length) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const current = asset ?? points.length - 1;
    setAtivo(Math.max(0, Math.min(points.length - 1, current + (e.key === 'ArrowRight' ? 1 : -1))));
  }

  const pct = variation?.percentage ?? null;
  const positive = (pct ?? 0) > 0;
  const neutral = pct == null || pct === 0;
  const lineColor = v.hidden || neutral
    ? 'text-text-secondary'
    : positive ? 'text-state-success-text' : 'text-text-error-primary';

  const summary = points.length >= 2 && !noData
    ? `Evolução do patrimônio de ${shortDay(points[0].t)} a ${shortDay(points[points.length - 1].t)}. Use as setas para percorrer os dias.`
    : 'Evolução do patrimônio indisponível.';

  if (loading) {
    return (
      <div className='mt-5' aria-busy style={{ height }}>
        <Skeleton className='h-full w-full rounded-2xl' />
      </div>
    );
  }

  if (noData) {
    return (
      <div className='mt-5 flex flex-col items-start gap-2 rounded-2xl border border-dashed border-border-button-default bg-background-primary-default/40 p-4'>
        <p className='text-body-2-medium text-text-primary'>
          {failed ? 'Histórico de preços indisponível agora' : 'Ainda não há histórico suficiente'}
        </p>
        <p className='text-caption-1-regular text-text-tertiary'>
          {failed
            ? 'Não foi possível falar com a CoinGecko. O patrimônio atual continua correto; tente de novo em instantes.'
            : 'O gráfico aparece quando a CoinGecko reconhece os ativos da carteira e há pelo menos dois dias de preços.'}
        </p>
        {failed ? (
          <Button variant='ghost' size='small' leadingIcon={RefreshLinear} onClick={onReload} className='-ms-1'>
            Tentar de novo
          </Button>
        ) : null}
      </div>
    );
  }

  // O contêiner com ref precisa existir desde o primeiro render para o
  // ResizeObserver medir a largura e liberar o desenho.
  const activeIndex = drawing ? (asset ?? points.length - 1) : 0;
  const activePoint = drawing?.coords[activeIndex] ?? null;
  const activeDatum = points[activeIndex] ?? null;
  const yLabel = drawing ? [drawing.max, (drawing.max + drawing.min) / 2, drawing.min] : [];

  return (
    <div
      ref={setArea}
      role={drawing ? 'group' : undefined}
      aria-label={drawing ? summary : undefined}
      tabIndex={drawing ? 0 : undefined}
      onKeyDown={onKey}
      onBlur={() => setAtivo(null)}
      onPointerMove={onMove}
      onPointerDown={onMove}
      onPointerLeave={() => setAtivo(null)}
      className='relative mt-5 touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background-secondary-default'
    >
      {drawing ? (
        <>
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className={cx('block overflow-visible', lineColor)}
            aria-hidden
          >
            <defs>
              <linearGradient id={`area-${id}`} x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0%' stopColor='currentColor' stopOpacity='0.26' />
                <stop offset='70%' stopColor='currentColor' stopOpacity='0.05' />
                <stop offset='100%' stopColor='currentColor' stopOpacity='0' />
              </linearGradient>
            </defs>

            {!v.hidden ? (
              <g className='text-text-tertiary'>
                {yLabel.map((value, i) => {
                  const y = 5 + (i / 2) * (height - 15);
                  return (
                    <g key={i}>
                      <line
                        x1={GUTTER}
                        x2={width}
                        y1={y}
                        y2={y}
                        stroke='currentColor'
                        strokeOpacity={i === 2 ? 0.22 : 0.12}
                        strokeDasharray={i === 2 ? undefined : '3 5'}
                      />
                      <text x={0} y={y + 3.5} fontSize='10' fill='currentColor' className='tabular-nums'>
                        {compact(value)}
                      </text>
                    </g>
                  );
                })}
              </g>
            ) : null}

            <path d={drawing.area} fill={`url(#area-${id})`} />
            <path d={drawing.row} fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />

            {asset != null && activePoint ? (
              <g>
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={5}
                  y2={drawing.base}
                  stroke='currentColor'
                  strokeOpacity='0.35'
                  strokeDasharray='3 4'
                />
                <circle cx={activePoint.x} cy={activePoint.y} r='4.5' fill='currentColor' stroke='var(--color-background-secondary-default)' strokeWidth='2' />
              </g>
            ) : (
              <circle
                cx={drawing.coords[drawing.coords.length - 1].x}
                cy={drawing.coords[drawing.coords.length - 1].y}
                r='4'
                fill='currentColor'
                stroke='var(--color-background-secondary-default)'
                strokeWidth='2'
              />
            )}
          </svg>

          <div
            className='mt-1 flex items-center justify-between text-caption-1-regular tabular-nums text-text-tertiary'
            style={{ paddingInlineStart: v.hidden ? 0 : GUTTER }}
          >
            <span>{shortDay(points[0].t)}</span>
            <span>{shortDay(points[points.length - 1].t)}</span>
          </div>

          {asset != null && activeDatum && activePoint ? (
            <div
              aria-hidden
              className={cx(
                'pointer-events-none absolute z-10 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 shadow-lg',
                activePoint.x > width * 0.62 ? '-translate-x-full' : '',
              )}
              style={{
                left: activePoint.x + (activePoint.x > width * 0.62 ? -10 : 10),
                top: Math.max(0, activePoint.y - 62),
              }}
            >
              <p className='whitespace-nowrap text-caption-1-regular text-text-tertiary'>{shortDay(activeDatum.t)}</p>
              <p className='whitespace-nowrap text-body-2-semibold tabular-nums text-text-primary'>{v.brl(activeDatum.value)}</p>
            </div>
          ) : null}
        </>
      ) : (
        <div style={{ height }} aria-hidden />
      )}
    </div>
  );
}
