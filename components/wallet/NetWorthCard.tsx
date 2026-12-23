'use client';

import { useState, type ComponentType } from 'react';
import { ChartSquareLinear, CheckCircleLinear, MoneyBagLinear, WalletLinear } from 'solar-icon-set';
import type { Quote, Transaction } from '@/lib/wallet';
import { RANGES, type Range } from '@/lib/wallet-history';
import type { FinancialEntry } from '@/lib/finance';
import { useNetWorthOptions } from '@/lib/net-worth-options';
import { cx } from '@/utils/cx';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Money, Delta, DeltaPill } from '@/components/ui/money';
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
              'flex h-9 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full px-1 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:flex-none',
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
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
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

function Metric({
  icon: IconComponent,
  tone,
  label,
  children,
}: {
  icon: ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  tone: 'accent' | 'success' | 'neutro';
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className='flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3'>
      <span
        className={cx(
          'grid size-8 shrink-0 place-items-center rounded-xl',
          tone === 'accent'
            ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
            : tone === 'success'
              ? 'bg-state-success-base text-state-success-text'
              : 'bg-background-tertiary-default text-text-secondary',
        )}
        aria-hidden
      >
        <IconComponent size={16} />
      </span>
      <div className='min-w-0 w-full'>
        <p className='truncate text-caption-1-regular text-text-tertiary'>{label}</p>
        <p className='truncate text-body-medium tabular-nums text-text-primary'>{children}</p>
      </div>
    </div>
  );
}

export function NetWorthCard({
  transactions,
  quotes,
  ids,
  current,
  money,
  entries,
  invested,
  realized,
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
  invested: number;
  realized: number;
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
    janela: period, caixinha: piggyBank, total, totalPoints, totalCoverage, variacao: variation, noSeries, hasRange,
    historyLoading, failed, reload,
  } = useNetWorthSeries({ transactions, quotes, ids, entries, range, options, current, money });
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
          <div className='grid grid-cols-2 gap-4 border-t border-separator-border pt-4'>
            <div className='space-y-2'><Skeleton className='h-3 w-20' /><Skeleton className='h-5 w-28' /></div>
            <div className='space-y-2'><Skeleton className='h-3 w-24' /><Skeleton className='h-5 w-28' /></div>
          </div>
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
            <div className='mt-3 flex flex-wrap items-center gap-1.5'>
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
              className='mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5'
              title={hasRange ? 'Variação do patrimônio no período, incluindo aportes e vendas' : undefined}
            >
              {hasRange && variation?.percentage != null ? (
                <>
                  <DeltaPill value={variation.percentage} />
                  <Money value={variation.absolute} tone='auto' className='text-body-2-semibold' />
                  <span className='text-body-2-regular text-text-tertiary'>no período</span>
                </>
              ) : options.cripto && current > 0 ? (
                <>
                  <DeltaPill value={unrealizedPct} />
                  <Money value={unrealized} tone='auto' className='text-body-2-semibold' />
                  <span className='text-body-2-regular text-text-tertiary'>não realizado</span>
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

          {options.cripto ? (
            <>
              <div className='mt-5 grid grid-cols-2 gap-4 border-t border-separator-border pt-4'>
                <Metric icon={WalletLinear} tone='accent' label='Capital investido'>
                  {noCardData ? '—' : <MaskedValue kind='brl' value={invested} />}
                </Metric>
                <Metric icon={MoneyBagLinear} tone='neutro' label='Lucro realizado'>
                  {noCardData ? '—' : <Money value={realized} />}
                </Metric>
              </div>

              {!noCardData ? (
                <div className='mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-separator-border pt-3 text-caption-1-regular text-text-tertiary'>
                  <span className='whitespace-nowrap'>Resultado não realizado</span>
                  <span className='flex shrink-0 items-center gap-2'>
                    <Money value={unrealized} tone='auto' className='text-caption-1-semibold' />
                    <Delta value={unrealizedPct} className='text-caption-1-semibold' />
                  </span>
                </div>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </Surface>
  );
}
