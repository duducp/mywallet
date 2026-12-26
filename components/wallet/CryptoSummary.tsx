'use client';

import { useMemo } from 'react';
import { WalletLinear } from 'solar-icon-set';
import { transactionTotal, walletSummary, type Position, type Transaction } from '@/lib/wallet';
import { currentMonth } from '@/lib/finance';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Delta, Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { CardHeader } from '@/components/ui/card-header';

/**
 * Topo da aba Cripto: valor de mercado, resultados e o movimento do mês. Fala
 * da carteira inteira, independente dos filtros das seções abaixo.
 */
export function CryptoSummary({ transactions, positions, result }: {
  transactions: Transaction[];
  positions: Position[];
  result: Map<string, number>;
}) {
  const summary = walletSummary(positions);
  const realized = positions.reduce((total, position) => total + position.realized, 0);

  const month = useMemo(() => {
    const key = currentMonth();
    const totals = { purchases: 0, sales: 0, realized: 0 };
    for (const transaction of transactions) {
      if (!transaction.data.startsWith(key)) continue;
      if (transaction.tipo === 'compra') totals.purchases += transactionTotal(transaction);
      else if (transaction.tipo === 'venda') {
        totals.sales += transactionTotal(transaction);
        totals.realized += result.get(transaction.id) ?? 0;
      }
    }
    return totals;
  }, [transactions, result]);

  return (
    <Surface className='p-4 max-md:p-5 lg:p-5'>
      <CardHeader icon={WalletLinear} title='Valor de mercado' />
      <p className='mt-3 text-title-1-semibold tabular-nums text-text-primary'>
        <MaskedValue kind='brl' value={summary.atual} />
      </p>

      <div className='mt-4 grid grid-cols-2 gap-4 border-t border-separator-border pt-4 sm:grid-cols-3'>
        <Stat
          label='Não realizado'
          value={<Money value={summary.naoReal} />}
          hint={<Delta value={summary.pct} className='text-caption-1-semibold' />}
          className='col-span-2 sm:col-span-1'
        />
        <Stat label='Investido' value={<MaskedValue kind='brl' value={summary.invested} />} />
        <Stat label='Realizado' value={<Money value={realized} />} />
      </div>

      {month.purchases > 0 || month.sales > 0 ? (
        <p className='mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-separator-border pt-3 text-caption-1-regular text-text-tertiary'>
          <span className='font-medium text-text-secondary'>Neste mês</span>
          <span>Compras <MaskedValue kind='brl' value={month.purchases} /></span>
          <span>Vendas <MaskedValue kind='brl' value={month.sales} /></span>
          {month.sales > 0 ? <span>Realizado <Money value={month.realized} /></span> : null}
        </p>
      ) : null}
    </Surface>
  );
}
