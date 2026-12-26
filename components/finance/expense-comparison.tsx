'use client';

import { useMemo } from 'react';
import { monthLabel, type FinancialEntry } from '@/lib/finance';
import { compareExpenses } from '@/lib/planning';
import { today } from '@/lib/format';
import { MaskedValue } from '@/components/ui/masked-value';

/** “R$ 320,00 a menos em saídas que em novembro, até o dia 26”. */
export function ExpenseComparison({ entries, month, className }: {
  entries: FinancialEntry[];
  month: string;
  className?: string;
}) {
  const comparison = useMemo(() => compareExpenses(entries, month, today()), [entries, month]);
  if (!comparison) return null;
  const { difference, previousMonth, untilDay } = comparison;
  const previousName = monthLabel(previousMonth).split(' ')[0];
  const period = untilDay ? `, até o dia ${untilDay}` : '';

  return (
    <p className={className}>
      {Math.abs(difference) < 0.01 ? (
        <>Mesmas saídas de {previousName}{period}</>
      ) : (
        <>
          <span className='text-caption-1-semibold text-text-primary'>
            <MaskedValue kind='brl' value={Math.abs(difference)} /> a {difference > 0 ? 'mais' : 'menos'}
          </span>{' '}
          em saídas que em {previousName}{period}
        </>
      )}
    </p>
  );
}
