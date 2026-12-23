'use client';

import { useMemo } from 'react';
import { AltArrowLeftLinear, AltArrowRightLinear, WadOfMoneyLinear } from 'solar-icon-set';
import {
  currentMonth, expenseByCategory, isCaixinha, monthKey, monthLabel, shiftMonth, summaryOf,
  type FinancialEntry,
} from '@/lib/finance';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { IconButton } from '@/components/ui/icon-button';
import { BalanceLineChart } from '@/components/finance/BalanceLineChart';
import { CardHeader } from '@/components/ui/card-header';

const SECTION_LABEL = 'text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary';

/**
 * Card “Resumo do mês” da aba Dinheiro: entradas/saídas/saldo, saídas por
 * categoria (top 4 + Outros) e a linha do saldo acumulado. Fala do mês
 * inteiro, independente dos filtros da lista.
 */
export function MonthSummary({ entries, month, onChangeMonth }: {
  entries: FinancialEntry[];
  month: string;
  onChangeMonth: (month: string) => void;
}) {
  const summary = useMemo(() => summaryOf(entries, month), [entries, month]);
  const hasFlow = useMemo(
    () => entries.some((e) => e.type !== 'transfer' && !isCaixinha(e) && monthKey(e.occurred_on) === month),
    [entries, month],
  );
  const categories = useMemo(() => {
    const sorted = expenseByCategory(entries, (e) => monthKey(e.occurred_on) === month);
    const top = sorted.slice(0, 4);
    const rest = sorted.slice(4).reduce((total, category) => total + category.value, 0);
    if (rest > 0) top.push({ label: 'Outros', value: rest });
    return top;
  }, [entries, month]);

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5'>
      <CardHeader
        icon={WadOfMoneyLinear}
        title='Resumo do mês'
        subtitle={monthLabel(month)}
        capitalizedSubtitle
        side={
          <div className='flex shrink-0 items-center gap-1'>
            <IconButton icon={AltArrowLeftLinear} label='Mês anterior' onClick={() => onChangeMonth(shiftMonth(month, -1))} />
            <IconButton icon={AltArrowRightLinear} label='Próximo mês' onClick={() => onChangeMonth(shiftMonth(month, 1))} />
          </div>
        }
      />

      <div className='mt-4 grid grid-cols-2 gap-4 border-t border-separator-border pt-4 sm:grid-cols-3'>
        <Stat label='Entradas' value={<Money value={summary.income} tone='sucesso' />} />
        <Stat label='Saídas' value={<Money value={-summary.expense} tone='erro' />} />
        <Stat
          label='Saldo do mês'
          value={<Money value={summary.balance} />}
          className='col-span-2 sm:col-span-1'
        />
      </div>

      {month !== currentMonth() ? (
        <button
          type='button'
          onClick={() => onChangeMonth(currentMonth())}
          className='mt-3 text-caption-1-medium text-accent-600 hover:underline dark:text-accent-400'
        >
          Voltar para este mês
        </button>
      ) : null}

      {categories.length ? (
        <div className='mt-4 border-t border-separator-border pt-4'>
          <p className={SECTION_LABEL}>
            Saídas por categoria
          </p>
          <ul className='mt-2.5 space-y-2.5'>
            {categories.map(({ label, value }) => {
              const pct = summary.expense > 0 ? (value / summary.expense) * 100 : 0;
              const pctText = pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
              return (
                <li key={label}>
                  <div className='flex items-baseline justify-between gap-3'>
                    <span className='min-w-0 truncate text-body-2-regular text-text-secondary'>{label}</span>
                    <span className='shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'>
                      <Money value={value} tone='neutro' />
                      <span aria-hidden> · </span>
                      {pctText}
                    </span>
                  </div>
                  <div className='mt-1 h-1.5 overflow-hidden rounded-full bg-background-tertiary-default' aria-hidden>
                    <div className='h-full rounded-full bg-accent-500' style={{ width: `${Math.min(100, Math.max(1, pct))}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {hasFlow ? (
        <div className='mt-4 border-t border-separator-border pt-4'>
          <p className={SECTION_LABEL}>
            Saldo acumulado no mês
          </p>
          <div className='mt-3'>
            <BalanceLineChart entries={entries} month={month} />
          </div>
        </div>
      ) : null}
    </Surface>
  );
}
