'use client';

import { useMemo } from 'react';
import { AltArrowDownLinear, AltArrowRightLinear, AltArrowUpLinear } from 'solar-icon-set';
import type { Position } from '@/lib/wallet';
import type { PricePoint } from '@/lib/wallet-history';
import { cx } from '@/utils/cx';
import { MaskedValue } from '@/components/ui/masked-value';
import { Money, Delta } from '@/components/ui/money';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { CompositionDonut } from '@/components/ui/composition-donut';
import { Sparkline } from '@/components/wallet/Sparkline';
import { surfaceClass } from '@/components/ui/surface';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { ListHeader, countLabel } from '@/components/ui/list-header';

function CompositionCard({
  title,
  items,
  label,
  className,
}: {
  title: string;
  items: { label: string; value: number }[];
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        surfaceClass,
        'p-4',
        className,
      )}
    >
      <h3 className='mb-3 text-caption-1-semibold uppercase tracking-[0.08em] text-text-tertiary'>
        {title}
      </h3>
      <CompositionDonut items={items} label={label} />
    </div>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='min-w-0 text-right'>
      <p className='truncate text-caption-1-regular text-text-tertiary'>{label}</p>
      <p className='truncate text-body-2-medium tabular-nums text-text-primary'>{children}</p>
    </div>
  );
}

function AssetRow({
  positionItem,
  series,
  onOpen,
}: {
  positionItem: Position;
  series: PricePoint[] | undefined;
  onOpen: (p: Position) => void;
}) {
  const p = positionItem;
  const sevenDays = series && series.length > 1 ? ((series[series.length - 1][1] - series[0][1]) / series[0][1]) * 100 : null;
  const positive = (sevenDays ?? 0) >= 0;

  return (
    <li>
      <button
        type='button'
        onClick={() => onOpen(p)}
        aria-label={`Ver detalhes de ${p.symbol} na ${p.platform}`}
        className={cx(
          'group grid w-full grid-cols-[auto_minmax(0,1fr)_auto_16px] items-center gap-x-2 rounded-2xl px-2 py-2.5 text-start outline-none transition-colors sm:gap-x-3 sm:px-3',
          'lg:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)_56px_16px] lg:gap-x-4 lg:px-4',
          'hover:bg-background-tertiary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        )}
      >
        <CryptoIcon symbol={p.symbol} dimension={34} />

        <div className='min-w-0'>
          <p className='truncate text-body-2-semibold text-text-primary'>{p.name}</p>
          <p className='flex items-center gap-1 truncate text-caption-1-regular text-text-tertiary'>
            <span className='truncate'>
              {p.symbol}
              <span className='hidden items-center gap-1 sm:inline-flex'>
                <span aria-hidden>·</span>
                <BrandAvatar name={p.platform} size={13} />
                {p.platform}
              </span>
            </span>
            {sevenDays != null ? (
              <span
                aria-hidden
                title={sevenDays >= 0 ? 'Tendência de alta em 7 dias' : 'Tendência de baixa em 7 dias'}
                className={cx('shrink-0 lg:hidden', positive ? 'text-state-success-text' : 'text-text-error-primary')}
              >
                {positive ? <AltArrowUpLinear size={11} /> : <AltArrowDownLinear size={11} />}
              </span>
            ) : null}
          </p>
        </div>

        <div className='min-w-0 text-right'>
          <p className='truncate text-body-2-semibold tabular-nums text-text-primary'>
            {p.currentValue != null ? <MaskedValue kind='brl' value={p.currentValue} /> : '—'}
          </p>
          <p className='text-caption-1-semibold tabular-nums'>
            <Delta value={p.pct} />
          </p>
        </div>

        <div className='hidden lg:block'>
          <Cell label='Saldo'>
            <MaskedValue kind='qtd' value={p.balance} />
          </Cell>
        </div>
        <div className='hidden lg:block'>
          <Cell label='Preço médio'>
            <MaskedValue kind='brl' value={p.average} />
          </Cell>
        </div>
        <div className='hidden lg:block'>
          <Cell label='Resultado'>
            <Money value={p.profit} />
          </Cell>
        </div>

        <Sparkline points={series} positive={positive} className='hidden w-14 lg:block' />

        <AltArrowRightLinear
          size={16}
          aria-hidden
          className='text-text-tertiary transition-transform group-hover:translate-x-0.5'
        />
      </button>
    </li>
  );
}

export function AssetList({
  positions,
  series7d,
  platforms,
  activePlatform,
  onFilterPlatform,
  onOpen,
  actions,
}: {
  positions: Position[];
  series7d: Map<string, PricePoint[]>;
  platforms: string[];
  activePlatform: string;
  onFilterPlatform: (platform: string) => void;
  onOpen: (p: Position) => void;
  actions?: React.ReactNode;
}) {
  const composition = useMemo(() => {
    const map = new Map<string, number>();
    for (const positionItem of positions) {
      map.set(positionItem.symbol, (map.get(positionItem.symbol) ?? 0) + (positionItem.currentValue ?? 0));
    }
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .filter((item) => item.value > 0);
  }, [positions]);

  const platformComposition = useMemo(() => {
    const map = new Map<string, number>();
    for (const positionItem of positions) {
      map.set(positionItem.platform, (map.get(positionItem.platform) ?? 0) + (positionItem.currentValue ?? 0));
    }
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .filter((item) => item.value > 0);
  }, [positions]);

  const hasComposition = composition.length >= 2;
  const hasPlatformComposition = platformComposition.length >= 2;
  const twoCompositions = hasComposition && hasPlatformComposition;

  return (
    <section aria-label='Seus ativos'>
      <ListHeader title='Seus ativos' count={countLabel(positions.length, 'ativo', 'ativos')} actions={actions} />

      {(hasComposition || hasPlatformComposition) ? (
        <div className={cx('mb-3 grid gap-3', twoCompositions && 'lg:grid-cols-2')}>
          {hasComposition ? (
            <CompositionCard
              title='Por ativo'
              items={composition}
              label='Distribuição da carteira por ativo'
              className={twoCompositions ? undefined : 'max-w-3xl'}
            />
          ) : null}
          {hasPlatformComposition ? (
            <CompositionCard
              title='Por plataforma'
              items={platformComposition}
              label='Distribuição da carteira por plataforma'
              className={twoCompositions ? undefined : 'max-w-3xl'}
            />
          ) : null}
        </div>
      ) : null}

      {platforms.length > 1 ? (
        <div
          role='group'
          aria-label='Filtrar ativos por plataforma'
          className='ticker-scroll -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0'
        >
          <ToggleChip active={!activePlatform} onClick={() => onFilterPlatform('')}>Todos</ToggleChip>
          {platforms.map((name) => (
            <ToggleChip key={name} active={activePlatform === name} onClick={() => onFilterPlatform(name)}>
              <BrandAvatar name={name} size={16} />
              {name}
            </ToggleChip>
          ))}
        </div>
      ) : null}

      <ul className={cx(surfaceClass, 'divide-y divide-separator-border p-1.5 lg:p-1')}>
        {positions.map((p) => (
          <AssetRow
            key={p.symbol + '|' + p.platform}
            positionItem={p}
            series={series7d.get(p.symbol.toUpperCase())}
            onOpen={onOpen}
          />
        ))}
      </ul>
    </section>
  );
}
