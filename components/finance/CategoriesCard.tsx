'use client';

import { useMemo } from 'react';
import { TagLinear } from 'solar-icon-set';
import { expenseByCategory, isCaixinha, monthKey, type FinancialEntry } from '@/lib/finance';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { EmptyState } from '@/components/ui/empty-state';
import { BalanceLineChart } from '@/components/finance/BalanceLineChart';

const SECTION_LABEL = 'text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary';

/** Para onde foi o dinheiro do mês: saídas por categoria e a linha do saldo. */
export function CategoriesCard({ entries, month }: { entries: FinancialEntry[]; month: string }) {
  const categories = useMemo(
    () => expenseByCategory(entries, (e) => monthKey(e.occurred_on) === month),
    [entries, month],
  );
  const total = categories.reduce((sum, category) => sum + category.value, 0);
  const hasFlow = useMemo(
    () => entries.some((e) => e.type !== 'transfer' && !isCaixinha(e) && monthKey(e.occurred_on) === month),
    [entries, month],
  );

  if (!hasFlow) {
    return (
      <EmptyState
        icon={TagLinear}
        title='Nada para mostrar neste mês'
        description='As categorias aparecem quando houver entradas ou saídas no mês.'
      />
    );
  }

  return (
    <div className='grid items-start gap-3 lg:grid-cols-2'>
      {categories.length ? (
        <Surface className='p-4 max-md:p-5'>
          <h2 className={SECTION_LABEL}>Saídas por categoria</h2>
          <ul className='mt-3 space-y-3'>
            {categories.map(({ label, value }) => {
              const pct = total > 0 ? (value / total) * 100 : 0;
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
        </Surface>
      ) : null}

      <Surface className='p-4 max-md:p-5'>
        <h2 className={SECTION_LABEL}>Saldo disponível no mês</h2>
        <div className='mt-3'>
          <BalanceLineChart entries={entries} month={month} />
        </div>
      </Surface>
    </div>
  );
}
