'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AltArrowRightLinear, ChartSquareLinear, CheckCircleLinear } from 'solar-icon-set';
import type { Quote, Transaction } from '@/lib/wallet';
import { RANGES, type Range } from '@/lib/wallet-history';
import type { FinancialEntry } from '@/lib/finance';
import { useNetWorthOptions } from '@/lib/net-worth-options';
import { cx } from '@/utils/cx';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Money, Delta } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { NetWorthChart } from '@/components/wallet/NetWorthChart';
import { useNetWorthSeries } from '@/components/wallet/use-net-worth-series';
import { useDensity } from '@/lib/density';
import { CardHeader } from '@/components/ui/card-header';

const SHORT_LABEL: Record<Range, string> = {
  '24h': '24h',
  '7d': '7d',
  '30d': '30d',
  '90d': '90d',
  total: 'Total',
};

function RangeSelector({ value, onChange }: { value: Range; onChange: (p: Range) => void }) {
  return (
    <div
      role='group'
      aria-label='Período do gráfico'
      className='flex w-full shrink-0 gap-0.5 rounded-full bg-background-tertiary-default p-1 sm:w-auto'
    >
      {RANGES.map((p) => {
        const active = p.value === value;
        return (
          <button
            key={p.value}
            type='button'
            aria-pressed={active}
            onClick={() => onChange(p.value)}
            className={cx(
              'touch-area flex h-9 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full px-1 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:flex-none',
              active
                ? 'bg-background-primary-default text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <span className='min-[360px]:hidden'>{SHORT_LABEL[p.value]}</span>
            <span className='hidden min-[360px]:inline'>{p.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function ComponentChip({ active, label, value, onToggle }: {
  active: boolean;
  label: string;
  value: number;
  onToggle: () => void;
}) {
  return (
    <button
      type='button'
      aria-pressed={active}
      aria-label={`${active ? 'Ocultar' : 'Mostrar'} ${label} no patrimônio`}
      onClick={onToggle}
      className={cx(
        'touch-area inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        active
          ? 'border-accent-200 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-900/60 dark:text-accent-300'
          : 'border-border-button-default text-text-tertiary hover:text-text-primary',
      )}
    >
      {active ? (
        <CheckCircleLinear size={14} aria-hidden />
      ) : (
        <span className='size-3.5 shrink-0 rounded-full border border-current' aria-hidden />
      )}
      {label}
      {active ? (
        <span className='text-caption-1-semibold text-text-secondary'>
          <Money value={value} />
        </span>
      ) : null}
    </button>
  );
}

export function NetWorthCard({
  transactions,
  quotes,
  ids,
  current,
  money,
  entries,
  unrealized,
  unrealizedPct,
  noData,
  loading,
}: {
  transactions: Transaction[];
  quotes: Quote[];
  ids: Map<string, string>;
  current: number;
  /** Saldo acumulado de entradas e saídas de dinheiro. */
  money: number;
  entries: FinancialEntry[];
  unrealized: number;
  unrealizedPct: number;
  noData: boolean;
  loading: boolean;
}) {
  const [range, setPeriodo] = useState<Range>('30d');
  const { density } = useDensity();
  const compact = density !== 'confortavel';
  const dense = density === 'enxuto';

  const { opcoes: options, alternar: toggle } = useNetWorthOptions();
  const {
    janela: period, caixinha: piggyBank, total, totalPoints, totalCoverage, variacao: variation, market, noSeries, hasRange,
    historyLoading, failed, reload,
  } = useNetWorthSeries({ transactions, quotes, ids, entries, range, options, current, money });
  // Separados porque salário não é rendimento: juntos, pareciam lucro.
  const flow = variation ? variation.absolute - market : 0;
  const hasCrypto = transactions.length > 0 || current !== 0;
  const hasMoney = entries.length > 0;
  const hasPiggyBank = piggyBank > 0;
  const noCardData = noData && !hasMoney;

  return (
    <Surface className='relative mb-4 overflow-hidden p-5 max-md:mb-6 lg:p-6'>
      <div aria-hidden className='pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-500/50 to-transparent' />

      {loading ? (
        <div className='space-y-4' aria-busy>
          <div className='flex items-center justify-between gap-3'>
            <Skeleton className='h-4 w-40' />
            <Skeleton className='h-9 w-56 rounded-full' />
          </div>
          <Skeleton className='h-12 w-64' />
          <Skeleton className='h-5 w-52' />
          <Skeleton className='h-[176px] w-full rounded-2xl' />
          <Skeleton className='h-5 w-full' />
        </div>
      ) : (
        <>
          <CardHeader
            icon={ChartSquareLinear}
            title='Patrimônio total'
            side={<RangeSelector value={range} onChange={setPeriodo} />}
            className='flex-col items-stretch sm:flex-row sm:items-center'
          />

          <p className='mt-4 text-[clamp(1.9rem,10.5vw,3.25rem)] font-semibold leading-none tracking-tight tabular-nums text-text-primary'>
            {noCardData ? '—' : <MaskedValue kind='brl' value={total} />}
          </p>

          {!noCardData ? (
            <div className='mt-3 flex flex-wrap items-center gap-1.5 max-lg:gap-y-3'>
              {hasCrypto ? (
                <ComponentChip
                  active={options.cripto}
                  label='Cripto'
                  value={current}
                  onToggle={() => toggle('cripto')}
                />
              ) : null}
              {hasMoney ? (
                <ComponentChip
                  active={options.dinheiro}
                  label='Dinheiro'
                  value={money}
                  onToggle={() => toggle('dinheiro')}
                />
              ) : null}
              {hasPiggyBank ? (
                <ComponentChip
                  active={options.caixinha}
                  label='Caixinha'
                  value={piggyBank}
                  onToggle={() => toggle('caixinha')}
                />
              ) : null}
            </div>
          ) : null}

          {noCardData ? (
            <p className='mt-3 text-body-2-regular text-text-tertiary'>Sem dados para exibir</p>
          ) : (
            <div
              className='mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1'
              title={hasRange ? 'Mercado é a variação de preço das criptos; o resto é dinheiro que entrou ou saiu no período' : undefined}
            >
              {hasRange && variation ? (
                <>
                  {hasCrypto && options.cripto ? (
                    <span className='text-body-2-regular text-text-tertiary'>
                      Mercado <Money value={market} tone='auto' className='text-body-2-semibold' />
                    </span>
                  ) : null}
                  <span className='text-body-2-regular text-text-tertiary'>
                    {flow < 0 ? 'Saiu' : 'Entrou'} <Money value={Math.abs(flow)} tone='neutro' className='text-body-2-semibold' />
                  </span>
                </>
              ) : null}
            </div>
          )}

          {!noCardData ? (
            <NetWorthChart
              points={totalPoints}
              loading={options.cripto && historyLoading && !failed}
              failed={noSeries}
              coverage={totalCoverage}
              onReload={reload}
              variation={variation}
              height={dense ? 96 : compact ? 124 : 150}
            />
          ) : null}

          {period.limited ? (
            <p className='mt-1 text-caption-1-regular text-text-tertiary'>
              O histórico do plano atual cobre os últimos 12 meses.
            </p>
          ) : null}

          {hasCrypto && !noCardData ? (
            <Link
              href='/wallet?tab=crypto'
              className='touch-area mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-separator-border pt-4 outline-none transition-colors hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring'
            >
              <span className='text-body-2-regular text-text-secondary'>Resultado em cripto</span>
              <span className='flex shrink-0 items-center gap-2'>
                <Money value={unrealized} tone='auto' className='text-body-2-semibold' />
                <Delta value={unrealizedPct} className='text-caption-1-semibold' />
                <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
              </span>
            </Link>
          ) : null}
        </>
      )}
    </Surface>
  );
}
