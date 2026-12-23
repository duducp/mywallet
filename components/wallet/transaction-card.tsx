'use client';

import { cx } from '@/utils/cx';
import { AltArrowRightLinear } from 'solar-icon-set';
import { transactionTotal } from '@/lib/wallet';
import type { Transaction } from '@/lib/wallet';
import { kindBadge, kindLabel } from '@/lib/transaction';
import { fmtDate } from '@/lib/format';
import { useValues } from '@/lib/privacy';
import { DataField } from '@/components/ui/data-field';
import { Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { Badge } from '@/components/ui/badge';
import { surfaceClass } from '@/components/ui/surface';

/** Card de um lançamento na lista do mobile. */
export function TransactionCard({ transaction, result }: {
  transaction: Transaction;
  result: number | null;
}) {
  const v = useValues();
  const total = transactionTotal(transaction);

  return (
    <article className={cx(surfaceClass, 'p-4')}>
      <div className='flex items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <CryptoIcon symbol={transaction.simbolo} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{transaction.nome}</p>
            <p className='flex min-w-0 items-center gap-1 truncate text-caption-1-regular text-text-tertiary'>
              <span className='truncate'>#{transaction.numero ?? '-'} · {transaction.simbolo}</span>
              <span aria-hidden>·</span>
              <BrandAvatar name={transaction.plataforma} size={14} />
              <span className='truncate'>{transaction.plataforma}</span>
            </p>
          </div>
        </div>
        <span className='flex shrink-0 items-center gap-2'>
          <Badge className={kindBadge(transaction.tipo)}>
            {kindLabel(transaction.tipo)}
          </Badge>
          <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
        </span>
      </div>

      <div className='mt-4 flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <p className='text-caption-1-medium text-text-tertiary'>
            {transaction.tipo === 'compra' ? 'Total pago' : transaction.tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição'}
          </p>
          <p className='text-title-2-semibold tabular-nums text-text-primary'><MaskedValue kind='brl' value={total} /></p>
        </div>
        {transaction.tipo === 'venda' && result != null ? (
          <div className='shrink-0 text-right'>
            <p className='text-caption-1-medium text-text-tertiary'>Resultado</p>
            <Money value={result} className='text-body-medium' />
          </div>
        ) : null}
      </div>

      <dl className='mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-separator-border pt-3'>
        <DataField label='Data'>{fmtDate(transaction.data)}</DataField>
        <DataField label='Quantidade'><MaskedValue kind='qtd' value={transaction.quantidade} /></DataField>
        <DataField label='Cotação'>{v.marketBrl(transaction.cotacao)}</DataField>
        {transaction.taxa > 0 ? <DataField label='Taxa'><MaskedValue kind='brl' value={transaction.taxa} /></DataField> : null}
      </dl>
    </article>
  );
}
