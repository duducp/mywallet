'use client';

import { cx } from '@/utils/cx';
import { AltArrowRightLinear } from 'solar-icon-set';
import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { entryBadge, accountText, entryLabel, entryAmount } from '@/lib/money-entry';
import { fmtDate } from '@/lib/format';
import { DataField } from '@/components/ui/data-field';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { Badge } from '@/components/ui/badge';
import { EntryIcon } from '@/components/finance/icons';
import { surfaceClass } from '@/components/ui/surface';

/** Card de uma movimentação na lista do mobile, espelhando o lançamento do cripto. */
export function EntryCard({ entry, num }: { entry: FinancialEntry; num?: number }) {
  const isTransfer = entry.type === 'transfer';

  return (
    <article className={cx(surfaceClass, 'p-4')}>
      <div className='flex items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <EntryIcon entry={entry} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{entry.description}</p>
            <p className='flex min-w-0 items-center gap-1 truncate text-caption-1-regular text-text-tertiary'>
              <span>#{num ?? '-'}</span>
              {entry.account ? (
                <>
                  <span aria-hidden>·</span>
                  <BrandAvatar name={entry.account} size={14} />
                  <span className='truncate'>{entry.account}</span>
                </>
              ) : null}
              {isTransfer && entry.account_to ? (
                <>
                  <span aria-hidden>→</span>
                  <BrandAvatar name={entry.account_to} size={14} />
                  <span className='truncate'>{entry.account_to}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>
        <span className='flex shrink-0 items-center gap-2'>
          <Badge className={entryBadge(entry)}>{entryLabel(entry)}</Badge>
          <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
        </span>
      </div>

      <div className='mt-4 flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <p className='text-caption-1-medium text-text-tertiary'>Valor</p>
          <p className='text-title-2-semibold tabular-nums text-text-primary'>
            <Money {...entryAmount(entry)} />
          </p>
        </div>
      </div>

      <dl className='mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-separator-border pt-3'>
        <DataField label='Data'>{fmtDate(entry.occurred_on)}</DataField>
        <DataField label='Categoria'>{categoryLabel(entry.type, entry.category)}</DataField>
        <DataField label='Conta'>{accountText(entry)}</DataField>
      </dl>
    </article>
  );
}
