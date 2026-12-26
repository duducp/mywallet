'use client';

import { cx } from '@/utils/cx';
import { AltArrowRightLinear } from 'solar-icon-set';
import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { accountText, entryAmount } from '@/lib/money-entry';
import { fmtDate } from '@/lib/format';
import { Money } from '@/components/ui/money';
import { EntryIcon } from '@/components/finance/icons';
import { surfaceClass } from '@/components/ui/surface';

/**
 * Movimentação na lista do mobile, em duas linhas para caber mais por tela.
 * Número, tipo e demais campos ficam no detalhe, a um toque.
 */
export function EntryCard({ entry }: { entry: FinancialEntry }) {
  const hasAccount = Boolean(entry.account || entry.account_to);
  return (
    <article className={cx(surfaceClass, 'flex items-center gap-3 p-3')}>
      <EntryIcon entry={entry} />
      <div className='min-w-0 flex-1'>
        <div className='flex items-baseline justify-between gap-3'>
          <p className='min-w-0 truncate text-body-2-medium text-text-primary'>{entry.description}</p>
          <Money {...entryAmount(entry)} className='shrink-0 text-body-2-semibold tabular-nums' />
        </div>
        <div className='mt-0.5 flex items-baseline justify-between gap-3 text-caption-1-regular text-text-tertiary'>
          <p className='min-w-0 truncate'>
            {categoryLabel(entry.type, entry.category)}{hasAccount ? ` · ${accountText(entry)}` : ''}
          </p>
          <p className='shrink-0 tabular-nums'>{fmtDate(entry.occurred_on)}</p>
        </div>
      </div>
      <AltArrowRightLinear size={16} className='shrink-0 text-text-tertiary' aria-hidden />
    </article>
  );
}
