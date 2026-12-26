'use client';

import { useMemo } from 'react';
import { AltArrowLeftLinear, AltArrowRightLinear, WadOfMoneyLinear } from 'solar-icon-set';
import { cashBalance, currentMonth, monthLabel, shiftMonth, summaryOf, type FinancialEntry } from '@/lib/finance';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { IconButton } from '@/components/ui/icon-button';
import { SummaryHead } from '@/components/ui/summary-head';
import { ExpenseComparison } from '@/components/finance/expense-comparison';

/**
 * Topo da aba Dinheiro: o saldo disponível (o mesmo número do Início e do total
 * das contas) e o fluxo do mês, independente dos filtros da lista.
 */
export function MonthSummary({ entries, month, onChangeMonth }: {
  entries: FinancialEntry[];
  month: string;
  onChangeMonth: (month: string) => void;
}) {
  const available = useMemo(() => cashBalance(entries), [entries]);
  const summary = useMemo(() => summaryOf(entries, month), [entries, month]);

  return (
    <Surface className='mb-3 p-4 lg:mb-4 lg:p-5'>
      <SummaryHead
        icon={WadOfMoneyLinear}
        title='Dinheiro disponível'
        value={<Money value={available} tone={available < 0 ? 'erro' : 'neutro'} />}
      />

      <div className='mt-3 flex items-center justify-between gap-2 border-t border-separator-border pt-1.5 lg:mt-4 lg:pt-3'>
        <div className='min-w-0'>
          <p className='truncate text-body-2-medium text-text-primary first-letter:uppercase' aria-live='polite'>{monthLabel(month)}</p>
          {month !== currentMonth() ? (
            <button
              type='button'
              onClick={() => onChangeMonth(currentMonth())}
              className='text-caption-1-medium text-accent-600 hover:underline dark:text-accent-400'
            >
              Voltar para este mês
            </button>
          ) : null}
        </div>
        <div className='flex shrink-0 items-center gap-1'>
          <IconButton icon={AltArrowLeftLinear} label='Mês anterior' onClick={() => onChangeMonth(shiftMonth(month, -1))} />
          <IconButton icon={AltArrowRightLinear} label='Próximo mês' onClick={() => onChangeMonth(shiftMonth(month, 1))} />
        </div>
      </div>

      <div className='mt-1 grid grid-cols-[repeat(3,auto)] justify-between gap-x-3 gap-y-2 lg:grid-cols-3 lg:justify-normal lg:gap-4 lg:mt-2'>
        <Stat compact label='Entradas' value={<Money value={summary.income} tone='sucesso' />} />
        <Stat compact label='Saídas' value={<Money value={-summary.expense} tone='erro' />} />
        <Stat compact label='Saldo do mês' value={<Money value={summary.balance} />} />
      </div>
      <ExpenseComparison entries={entries} month={month} className='mt-2 text-caption-1-regular text-text-tertiary' />
    </Surface>
  );
}
