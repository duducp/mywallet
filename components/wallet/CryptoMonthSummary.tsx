'use client';

import { useMemo } from 'react';
import { ChartSquareLinear } from 'solar-icon-set';
import { transactionTotal } from '@/lib/wallet';
import { currentMonth, monthLabel } from '@/lib/finance';
import type { Transaction } from '@/lib/wallet';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { CardHeader } from '@/components/ui/card-header';

/** Panorama do mês atual na Cripto: compras, vendas e resultado realizado. */
export function CryptoMonthSummary({ transactions, result }: {
  transactions: Transaction[];
  result: Map<string, number>;
}) {
  const month = currentMonth();

  const summary = useMemo(() => {
    let purchases = 0;
    let sales = 0;
    let realized = 0;
    let total = 0;
    for (const l of transactions) {
      if (!l.data.startsWith(month)) continue;
      total++;
      if (l.tipo === 'compra') purchases += transactionTotal(l);
      else if (l.tipo === 'venda') {
        sales += transactionTotal(l);
        realized += result.get(l.id) ?? 0;
      }
    }
    return { purchases, sales, realized, total };
  }, [transactions, result, month]);

  if (summary.total === 0) return null;

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5 lg:p-5'>
      <CardHeader icon={ChartSquareLinear} title='Resumo do mês' subtitle={monthLabel(month)} capitalizedSubtitle />

      <div className='mt-4 grid grid-cols-2 gap-4 border-t border-separator-border pt-4 sm:grid-cols-3'>
        <Stat label='Compras' value={<MaskedValue kind='brl' value={summary.purchases} />} />
        <Stat label='Vendas' value={<MaskedValue kind='brl' value={summary.sales} />} />
        <Stat
          label='Resultado realizado'
          value={<Money value={summary.realized} />}
          className='col-span-2 sm:col-span-1'
        />
      </div>
    </Surface>
  );
}
