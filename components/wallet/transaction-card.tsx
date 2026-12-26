'use client';

import { cx } from '@/utils/cx';
import { AltArrowRightLinear } from 'solar-icon-set';
import { isSale, transactionTotal, type Transaction } from '@/lib/wallet';
import { transactionBadge, transactionLabel } from '@/lib/transaction';
import { fmtDate } from '@/lib/format';
import { Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { Badge } from '@/components/ui/badge';
import { surfaceClass } from '@/components/ui/surface';

/**
 * Lançamento na lista do mobile, em linhas curtas para caber mais por tela.
 * Número, cotação e taxa ficam no detalhe, a um toque.
 */
export function TransactionCard({ transaction, result }: {
  transaction: Transaction;
  result: number | null;
}) {
  return (
    <article className={cx(surfaceClass, 'flex items-center gap-3 p-3')}>
      <CryptoIcon symbol={transaction.simbolo} />
      <div className='min-w-0 flex-1'>
        <div className='flex items-center justify-between gap-3'>
          <p className='flex min-w-0 items-center gap-1.5 text-body-2-medium text-text-primary'>
            <span className='truncate'>{transaction.nome}</span>
            <Badge compact className={cx('shrink-0', transactionBadge(transaction))}>{transactionLabel(transaction)}</Badge>
          </p>
          <p className='shrink-0 text-body-2-semibold tabular-nums text-text-primary'>
            <MaskedValue kind='brl' value={transactionTotal(transaction)} />
          </p>
        </div>
        <div className='mt-0.5 flex items-baseline justify-between gap-3 text-caption-1-regular text-text-tertiary'>
          <p className='min-w-0 truncate'>
            <MaskedValue kind='qtd' value={transaction.quantidade} /> {transaction.simbolo} · {transaction.plataforma}
          </p>
          <p className='shrink-0 tabular-nums'>{fmtDate(transaction.data)}</p>
        </div>
        {isSale(transaction) && result != null ? (
          <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
            Resultado <Money value={result} className='text-caption-1-semibold' />
          </p>
        ) : null}
      </div>
      <AltArrowRightLinear size={16} className='shrink-0 text-text-tertiary' aria-hidden />
    </article>
  );
}
